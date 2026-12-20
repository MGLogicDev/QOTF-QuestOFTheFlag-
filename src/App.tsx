import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { CanvasBackground } from './components/CanvasBackground';
import { ConfettiOverlay } from './components/ConfettiOverlay';
import { Footer } from './components/Footer';
import { GameTopBar } from './components/GameTopBar';
import {
  BGM_TRACKS,
  KEY_SETS,
  THEMES,
  createDefaultCategories,
  createId,
  createSampleCategories,
} from './data/constants';
import { GameScreen, type AnswerFeedbackState } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { HostGameScreen } from './screens/HostGameScreen';
import { HostLobbyScreen } from './screens/HostLobbyScreen';
import { JoinScreen } from './screens/JoinScreen';
import { PlayerControllerScreen } from './screens/PlayerControllerScreen';
import { PlayerSetupScreen } from './screens/PlayerSetupScreen';
import { QuestionsSetupScreen } from './screens/QuestionsSetupScreen';
import { ReadyScreen } from './screens/ReadyScreen';
import { SettingsSetupScreen } from './screens/SettingsSetupScreen';
import { SummaryScreen } from './screens/SummaryScreen';
import type {
  ActiveQuestion,
  CategoryDraft,
  MatchSettings,
  PlayerConfig,
  PlayerStats,
  RoomPhase,
  RoomPlayer,
  RoomStateSnapshot,
  ScreenId,
  TeamSide,
} from './types/game';
import { audioEngine } from './utils/audio';
import { RoomClient, generateGamePin } from './utils/roomClient';

function getInitialPinFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('pin') || '').replace(/\D/g, '').slice(0, 6);
}

export const App: React.FC = () => {
  const initialUrlPin = useMemo(() => getInitialPinFromUrl(), []);

  const [screen, setScreen] = useState<ScreenId>(
    initialUrlPin.length === 6 ? 'join' : 'home',
  );
  const [themeIndex, setThemeIndex] = useState(0);

  const [p1, setP1] = useState<PlayerConfig>({
    name: 'Player 1',
    emoji: '💪',
    keySet: 'num_1234',
  });
  const [p2, setP2] = useState<PlayerConfig>({
    name: 'Player 2',
    emoji: '💪',
    keySet: 'numpad_1234',
  });

  const [categories, setCategories] = useState<CategoryDraft[]>(() =>
    createSampleCategories(),
  );

  const [settings, setSettings] = useState<MatchSettings>({
    questionTimeLimit: 10,
    readyTimeLimit: 3,
    readyAnimation: 'bounce',
    bgmTrack: BGM_TRACKS[0].value,
    bgmVolume: 0.5,
  });

  const [isPreviewingBgm, setIsPreviewingBgm] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Local 1v1 & Shared Match State
  const [activeQuestions, setActiveQuestions] = useState<ActiveQuestion[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [readyCount, setReadyCount] = useState(3);
  const [timeLeft, setTimeLeft] = useState(10);
  const [ropePosition, setRopePosition] = useState(50);
  const [lastImpulse, setLastImpulse] = useState<{
    id: number;
    delta: number;
    side: 1 | 2 | 0;
  }>({ id: 0, delta: 0, side: 0 });

  const [p1SelectedIdx, setP1SelectedIdx] = useState<number | null>(null);
  const [p2SelectedIdx, setP2SelectedIdx] = useState<number | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [p1Feedback, setP1Feedback] = useState<AnswerFeedbackState>('idle');
  const [p2Feedback, setP2Feedback] = useState<AnswerFeedbackState>('idle');

  const [p1Stats, setP1Stats] = useState<PlayerStats>({ correct: 0, wrong: 0 });
  const [p2Stats, setP2Stats] = useState<PlayerStats>({ correct: 0, wrong: 0 });

  // ===== Kahoot-Style Room State =====
  const roomClientRef = useRef<RoomClient | null>(null);
  const [hostedPin, setHostedPin] = useState<string | null>(null);
  const [roomPhase, setRoomPhase] = useState<RoomPhase>('lobby');
  const [roomPlayers, setRoomPlayers] = useState<RoomPlayer[]>([]);
  const [returnToHostLobby, setReturnToHostLobby] = useState(false);

  // Player-side Room State
  const [myPlayerId] = useState<string>(() => `pl-${createId()}`);
  const [joinedPin, setJoinedPin] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [playerSnapshot, setPlayerSnapshot] = useState<RoomStateSnapshot | null>(
    null,
  );
  const [mySelectedOptionIdx, setMySelectedOptionIdx] = useState<number | null>(
    null,
  );

  // Refs for fresh state inside timers/callbacks
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;

  const p1SelectedRef = useRef(p1SelectedIdx);
  p1SelectedRef.current = p1SelectedIdx;

  const p2SelectedRef = useRef(p2SelectedIdx);
  p2SelectedRef.current = p2SelectedIdx;

  const isRevealedRef = useRef(isRevealed);
  isRevealedRef.current = isRevealed;

  const ropePosRef = useRef(ropePosition);
  ropePosRef.current = ropePosition;

  const roomPlayersRef = useRef(roomPlayers);
  roomPlayersRef.current = roomPlayers;

  const hostedPinRef = useRef(hostedPin);
  hostedPinRef.current = hostedPin;

  const roomPhaseRef = useRef(roomPhase);
  roomPhaseRef.current = roomPhase;

  const currentQIndexRef = useRef(currentQIndex);
  currentQIndexRef.current = currentQIndex;

  const activeQuestionsRef = useRef(activeQuestions);
  activeQuestionsRef.current = activeQuestions;

  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeTheme = THEMES[themeIndex];

  const team1PlayersCount = useMemo(
    () => roomPlayers.filter((pl) => pl.team === 1).length,
    [roomPlayers],
  );
  const team2PlayersCount = useMemo(
    () => roomPlayers.filter((pl) => pl.team === 2).length,
    [roomPlayers],
  );
  const isTeamMode =
    Boolean(hostedPin) && (team1PlayersCount > 1 || team2PlayersCount > 1);

  const team1Name = useMemo(() => {
    const custom = p1.name.trim();
    if (isTeamMode) {
      return !custom || custom === 'Player 1' ? 'Team 1' : custom;
    }
    return custom || 'Player 1';
  }, [isTeamMode, p1.name]);

  const team2Name = useMemo(() => {
    const custom = p2.name.trim();
    if (isTeamMode) {
      return !custom || custom === 'Player 2' ? 'Team 2' : custom;
    }
    return custom || 'Player 2';
  }, [isTeamMode, p2.name]);

  const clearAdvanceTimeout = useCallback(() => {
    if (advanceTimeoutRef.current !== null) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  }, []);

  // Initialize RoomClient once
  useEffect(() => {
    const client = new RoomClient();
    roomClientRef.current = client;
    return () => {
      clearAdvanceTimeout();
      audioEngine.stopTickingSound();
      audioEngine.stopBgm();
      client.dispose();
    };
  }, [clearAdvanceTimeout]);

  // Sync theme attribute on document.body
  useEffect(() => {
    document.body.setAttribute('data-theme', activeTheme.id);
  }, [activeTheme.id]);

  // Unlock Web Audio on first pointer interaction
  useEffect(() => {
    const unlock = () => audioEngine.ensureContext();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const validQuestionCount = useMemo(() => {
    let total = 0;
    for (const cat of categories) {
      for (const q of cat.questions) {
        if (q.text.trim() && q.options.every((o) => o.trim() !== '')) {
          total++;
        }
      }
    }
    return total;
  }, [categories]);

  const compileQuestions = useCallback((): ActiveQuestion[] => {
    const compiled: ActiveQuestion[] = [];
    for (const cat of categories) {
      const catName = cat.name.trim() || 'General';
      for (const q of cat.questions) {
        const text = q.text.trim();
        const opts = q.options.map((o) => o.trim()) as [
          string,
          string,
          string,
          string,
        ];
        if (text && opts.every((o) => o !== '')) {
          compiled.push({
            id: q.id,
            category: catName,
            text,
            options: opts,
            correct: q.correct,
          });
        }
      }
    }
    return compiled;
  }, [categories]);

  const stopPreviewIfActive = useCallback(() => {
    if (isPreviewingBgm) {
      audioEngine.stopBgm();
      setIsPreviewingBgm(false);
    }
  }, [isPreviewingBgm]);

  const winnerText = useMemo(() => {
    if (ropePosition < 50) return `${team1Name} Wins!`;
    if (ropePosition > 50) return `${team2Name} Wins!`;
    return "It's a Tie!";
  }, [team1Name, team2Name, ropePosition]);

  // Broadcast latest Host Room snapshot whenever host state changes
  useEffect(() => {
    if (!hostedPin || !roomClientRef.current) return;
    const q = activeQuestions[currentQIndex] ?? null;
    const snapshot: RoomStateSnapshot = {
      pin: hostedPin,
      phase: roomPhase,
      theme: activeTheme.id,
      roundNumber: currentQIndex + 1,
      totalQuestions: activeQuestions.length,
      readyCount,
      timeLeft,
      ropePosition,
      lastImpulse,
      currentQuestion: q
        ? {
            id: q.id,
            category: q.category,
            text: q.text,
            options: q.options,
            correct: roomPhase === 'reveal' ? q.correct : undefined,
          }
        : null,
      players: roomPlayers,
      team1Name,
      team2Name,
      winnerText,
    };
    roomClientRef.current.broadcastState(hostedPin, snapshot);
  }, [
    hostedPin,
    roomPhase,
    activeTheme.id,
    activeQuestions,
    currentQIndex,
    readyCount,
    timeLeft,
    ropePosition,
    lastImpulse,
    roomPlayers,
    team1Name,
    team2Name,
    winnerText,
  ]);

  const endHostMatch = useCallback(() => {
    clearAdvanceTimeout();
    audioEngine.stopTickingSound();
    audioEngine.stopBgm();
    audioEngine.playCelebrationTone();

    const t1Correct = roomPlayersRef.current
      .filter((p) => p.team === 1)
      .reduce((acc, p) => acc + p.correct, 0);
    const t1Wrong = roomPlayersRef.current
      .filter((p) => p.team === 1)
      .reduce((acc, p) => acc + p.wrong, 0);
    const t2Correct = roomPlayersRef.current
      .filter((p) => p.team === 2)
      .reduce((acc, p) => acc + p.correct, 0);
    const t2Wrong = roomPlayersRef.current
      .filter((p) => p.team === 2)
      .reduce((acc, p) => acc + p.wrong, 0);

    setP1Stats({ correct: t1Correct, wrong: t1Wrong });
    setP2Stats({ correct: t2Correct, wrong: t2Wrong });
    setRoomPhase('summary');
    setScreen('summary');
  }, [clearAdvanceTimeout]);

  const revealHostAnswersAndAdvance = useCallback(() => {
    if (isRevealedRef.current) return;
    isRevealedRef.current = true;
    setIsRevealed(true);
    setRoomPhase('reveal');
    audioEngine.stopTickingSound();

    const q = activeQuestionsRef.current[currentQIndexRef.current];
    if (!q) return;

    let netDelta = 0;
    let anyCorrect = false;

    const updatedPlayers = roomPlayersRef.current.map((player) => {
      if (player.lastAnswerIdx === null) {
        return {
          ...player,
          lastAnswerCorrect: false,
          lastPointsEarned: 0,
          streak: 0,
        };
      }
      const ok = player.lastAnswerIdx === q.correct;
      if (ok) {
        anyCorrect = true;
        const speedBonus = Math.round(
          (timeLeftRef.current / Math.max(1, settings.questionTimeLimit)) * 500,
        );
        const pts = 500 + speedBonus;
        netDelta += player.team === 1 ? -9 : 9;
        return {
          ...player,
          score: player.score + pts,
          correct: player.correct + 1,
          streak: player.streak + 1,
          lastAnswerCorrect: true,
          lastPointsEarned: pts,
        };
      } else {
        netDelta += player.team === 1 ? 3 : -3;
        return {
          ...player,
          wrong: player.wrong + 1,
          streak: 0,
          lastAnswerCorrect: false,
          lastPointsEarned: 0,
        };
      }
    });

    roomPlayersRef.current = updatedPlayers;
    setRoomPlayers(updatedPlayers);

    if (updatedPlayers.some((p) => p.lastAnswerIdx !== null)) {
      audioEngine.playOptionTone(anyCorrect);
    }

    const clampedDelta = Math.max(-22, Math.min(22, netDelta));
    const nextRope = Math.max(5, Math.min(95, ropePosRef.current + clampedDelta));
    ropePosRef.current = nextRope;
    setRopePosition(nextRope);
    setLastImpulse((prev) => ({
      id: prev.id + 1,
      delta: clampedDelta,
      side: clampedDelta < 0 ? 1 : clampedDelta > 0 ? 2 : 0,
    }));

    clearAdvanceTimeout();
    advanceTimeoutRef.current = setTimeout(() => {
      advanceTimeoutRef.current = null;
      const nextIdx = currentQIndexRef.current + 1;
      if (
        nextIdx >= activeQuestionsRef.current.length ||
        nextRope <= 10 ||
        nextRope >= 90
      ) {
        endHostMatch();
      } else {
        const resetPlayers = roomPlayersRef.current.map((p) => ({
          ...p,
          lastAnswerIdx: null,
          lastAnswerCorrect: null,
          lastPointsEarned: 0,
        }));
        roomPlayersRef.current = resetPlayers;
        setRoomPlayers(resetPlayers);
        isRevealedRef.current = false;
        timeLeftRef.current = settings.questionTimeLimit;
        setIsRevealed(false);
        setCurrentQIndex(nextIdx);
        setTimeLeft(settings.questionTimeLimit);
        setRoomPhase('question');
      }
    }, 2200);
  }, [clearAdvanceTimeout, endHostMatch, settings.questionTimeLimit]);

  // Subscribe to RoomClient events (Host & Player handlers)
  useEffect(() => {
    const client = roomClientRef.current;
    if (!client) return;

    return client.subscribe((event) => {
      // HOST EVENTS
      if (hostedPinRef.current && 'pin' in event && event.pin === hostedPinRef.current) {
        if (event.type === 'player_join') {
          audioEngine.playClickTone();
          setRoomPlayers((prev) => {
            if (prev.some((p) => p.id === event.playerId)) return prev;
            const t1Count = prev.filter((p) => p.team === 1).length;
            const t2Count = prev.filter((p) => p.team === 2).length;
            const assignedTeam: TeamSide =
              event.preferredTeam === 'auto'
                ? t1Count <= t2Count
                  ? 1
                  : 2
                : event.preferredTeam;
            const next: RoomPlayer[] = [
              ...prev,
              {
                id: event.playerId,
                name: event.name || 'Player',
                emoji: event.emoji || '🦊',
                team: assignedTeam,
                score: 0,
                correct: 0,
                wrong: 0,
                streak: 0,
                lastAnswerIdx: null,
                lastAnswerCorrect: null,
                lastPointsEarned: 0,
              },
            ];
            roomPlayersRef.current = next;
            return next;
          });
          return;
        }

        if (event.type === 'player_leave') {
          setRoomPlayers((prev) => {
            const next = prev.filter((p) => p.id !== event.playerId);
            roomPlayersRef.current = next;
            return next;
          });
          return;
        }

        if (event.type === 'player_answer') {
          if (roomPhaseRef.current !== 'question' || isRevealedRef.current) return;
          const activeQ = activeQuestionsRef.current[currentQIndexRef.current];
          if (!activeQ || event.questionId !== activeQ.id) return;

          audioEngine.playClickTone();
          const next = roomPlayersRef.current.map((p) =>
            p.id === event.playerId && p.lastAnswerIdx === null
              ? { ...p, lastAnswerIdx: event.optionIdx }
              : p,
          );
          roomPlayersRef.current = next;
          setRoomPlayers(next);

          if (next.length > 0 && next.every((p) => p.lastAnswerIdx !== null)) {
            revealHostAnswersAndAdvance();
          }
          return;
        }
      }

      // PLAYER EVENTS
      if (event.type === 'room_error') {
        setJoinError(event.error);
        setJoinedPin(null);
        setScreen('join');
        return;
      }

      if (event.type === 'joined_ack' && event.playerId === myPlayerId) {
        setJoinError(null);
        setScreen('player-controller');
        return;
      }

      if (event.type === 'state_sync' && joinedPin && event.pin === joinedPin) {
        setPlayerSnapshot((prev) => {
          if (
            prev?.currentQuestion?.id !== event.payload.currentQuestion?.id ||
            (prev?.phase !== 'question' && event.payload.phase === 'question')
          ) {
            setMySelectedOptionIdx(null);
          }
          return event.payload;
        });
        // Match host's theme on player device
        const idx = THEMES.findIndex((t) => t.id === event.payload.theme);
        if (idx !== -1) setThemeIndex(idx);
        return;
      }

      if (event.type === 'room_closed' && joinedPin && event.pin === joinedPin) {
        setJoinedPin(null);
        setPlayerSnapshot(null);
        setJoinError('Host ended the session.');
        setScreen('join');
      }
    });
  }, [joinedPin, myPlayerId, revealHostAnswersAndAdvance]);

  const handleCycleTheme = () => {
    audioEngine.playClickTone();
    setThemeIndex((prev) => (prev + 1) % THEMES.length);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioEngine.setMuted(next);
    if (!next) audioEngine.playClickTone();
  };

  const handleNavigate = (next: ScreenId) => {
    audioEngine.playClickTone();
    clearAdvanceTimeout();
    stopPreviewIfActive();
    setScreen(next);
  };

  const handleTogglePreview = () => {
    if (isPreviewingBgm) {
      audioEngine.stopBgm();
      setIsPreviewingBgm(false);
    } else {
      audioEngine.startBgm(settings.bgmTrack, settings.bgmVolume);
      setIsPreviewingBgm(true);
    }
  };

  const handleChangeSettings = (next: MatchSettings) => {
    setSettings(next);
    audioEngine.setBgmVolume(next.bgmVolume);
    if (next.bgmTrack === 'none' && isPreviewingBgm) {
      audioEngine.stopBgm();
      setIsPreviewingBgm(false);
    } else if (isPreviewingBgm && next.bgmTrack !== settings.bgmTrack) {
      audioEngine.startBgm(next.bgmTrack, next.bgmVolume);
    }
  };

  // ===== Host Room Actions =====
  const handleHostRoom = () => {
    audioEngine.playClickTone();
    stopPreviewIfActive();
    const pin = generateGamePin();
    setHostedPin(pin);
    hostedPinRef.current = pin;
    setRoomPlayers([]);
    roomPlayersRef.current = [];
    setRoomPhase('lobby');
    setReturnToHostLobby(true);
    roomClientRef.current?.createRoom(pin);
    setScreen('host-lobby');
  };

  const handleCloseHostRoom = () => {
    audioEngine.playClickTone();
    clearAdvanceTimeout();
    audioEngine.stopTickingSound();
    audioEngine.stopBgm();
    if (hostedPin) {
      roomClientRef.current?.closeRoom(hostedPin);
    }
    setHostedPin(null);
    hostedPinRef.current = null;
    setRoomPlayers([]);
    setReturnToHostLobby(false);
    setScreen('home');
  };

  const handleStartHostMatch = () => {
    audioEngine.playClickTone();
    stopPreviewIfActive();

    const compiled = compileQuestions();
    if (compiled.length === 0) {
      window.alert('Please add at least one complete question!');
      return;
    }

    clearAdvanceTimeout();
    const resetPlayers = roomPlayersRef.current.map((p) => ({
      ...p,
      score: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      lastAnswerIdx: null,
      lastAnswerCorrect: null,
      lastPointsEarned: 0,
    }));
    roomPlayersRef.current = resetPlayers;
    setRoomPlayers(resetPlayers);

    isRevealedRef.current = false;
    timeLeftRef.current = settings.questionTimeLimit;
    ropePosRef.current = 50;

    setActiveQuestions(compiled);
    setCurrentQIndex(0);
    setRopePosition(50);
    setIsRevealed(false);
    setReadyCount(settings.readyTimeLimit);
    setRoomPhase('ready');

    audioEngine.stopTickingSound();
    audioEngine.startBgm(settings.bgmTrack, settings.bgmVolume);
    setScreen('ready');
  };

  // ===== Player Join Actions =====
  const handleJoinRoomSubmit = (
    pin: string,
    name: string,
    emoji: string,
    preferredTeam: TeamSide | 'auto',
  ) => {
    audioEngine.playClickTone();
    setJoinError(null);
    setJoinedPin(pin);
    setMySelectedOptionIdx(null);
    roomClientRef.current?.joinRoom(pin, myPlayerId, name, emoji, preferredTeam);
  };

  const handlePlayerSelectOption = (idx: number) => {
    if (!joinedPin || !playerSnapshot?.currentQuestion) return;
    if (mySelectedOptionIdx !== null) return;
    audioEngine.playClickTone();
    setMySelectedOptionIdx(idx);
    roomClientRef.current?.submitAnswer(
      joinedPin,
      myPlayerId,
      playerSnapshot.currentQuestion.id,
      idx,
    );
  };

  const handlePlayerLeave = () => {
    audioEngine.playClickTone();
    if (joinedPin) {
      roomClientRef.current?.leaveRoom(joinedPin, myPlayerId);
    }
    setJoinedPin(null);
    setPlayerSnapshot(null);
    setMySelectedOptionIdx(null);
    setJoinError(null);
    setScreen('home');
  };

  // ===== Local 1v1 Actions =====
  const endLocalGame = useCallback(() => {
    clearAdvanceTimeout();
    audioEngine.stopTickingSound();
    audioEngine.stopBgm();
    audioEngine.playCelebrationTone();
    setScreen('summary');
  }, [clearAdvanceTimeout]);

  const revealLocalAnswersAndAdvance = useCallback(() => {
    if (isRevealedRef.current) return;
    isRevealedRef.current = true;
    setIsRevealed(true);
    audioEngine.stopTickingSound();

    const q = activeQuestionsRef.current[currentQIndexRef.current];
    if (!q) return;

    const p1Choice = p1SelectedRef.current;
    const p2Choice = p2SelectedRef.current;
    let delta = 0;
    let anyCorrect = false;

    if (p1Choice !== null) {
      const ok = p1Choice === q.correct;
      setP1Feedback(ok ? 'correct' : 'wrong');
      if (ok) {
        anyCorrect = true;
        delta -= 8;
        setP1Stats((prev) => ({ ...prev, correct: prev.correct + 1 }));
      } else {
        delta += 4;
        setP1Stats((prev) => ({ ...prev, wrong: prev.wrong + 1 }));
      }
    }

    if (p2Choice !== null) {
      const ok = p2Choice === q.correct;
      setP2Feedback(ok ? 'correct' : 'wrong');
      if (ok) {
        anyCorrect = true;
        delta += 8;
        setP2Stats((prev) => ({ ...prev, correct: prev.correct + 1 }));
      } else {
        delta -= 4;
        setP2Stats((prev) => ({ ...prev, wrong: prev.wrong + 1 }));
      }
    }

    if (p1Choice !== null || p2Choice !== null) {
      audioEngine.playOptionTone(anyCorrect);
    }

    const clampedRope = Math.max(5, Math.min(95, ropePosRef.current + delta));
    setRopePosition(clampedRope);
    ropePosRef.current = clampedRope;
    setLastImpulse((prev) => ({
      id: prev.id + 1,
      delta,
      side: delta < 0 ? 1 : delta > 0 ? 2 : 0,
    }));

    clearAdvanceTimeout();
    advanceTimeoutRef.current = setTimeout(() => {
      advanceTimeoutRef.current = null;
      const nextIdx = currentQIndexRef.current + 1;
      if (
        nextIdx >= activeQuestionsRef.current.length ||
        clampedRope <= 10 ||
        clampedRope >= 90
      ) {
        endLocalGame();
      } else {
        p1SelectedRef.current = null;
        p2SelectedRef.current = null;
        isRevealedRef.current = false;
        timeLeftRef.current = settings.questionTimeLimit;
        setCurrentQIndex(nextIdx);
        setP1SelectedIdx(null);
        setP2SelectedIdx(null);
        setIsRevealed(false);
        setP1Feedback('idle');
        setP2Feedback('idle');
        setTimeLeft(settings.questionTimeLimit);
      }
    }, 1350);
  }, [clearAdvanceTimeout, endLocalGame, settings.questionTimeLimit]);

  const handleSelectLocalOption = useCallback(
    (player: 1 | 2, idx: number) => {
      if (screen !== 'game' || isRevealedRef.current) return;
      if (player === 1 && p1SelectedRef.current !== null) return;
      if (player === 2 && p2SelectedRef.current !== null) return;

      audioEngine.playClickTone();

      if (player === 1) {
        p1SelectedRef.current = idx;
        setP1SelectedIdx(idx);
        setP1Feedback('locked');
      } else {
        p2SelectedRef.current = idx;
        setP2SelectedIdx(idx);
        setP2Feedback('locked');
      }

      if (p1SelectedRef.current !== null && p2SelectedRef.current !== null) {
        revealLocalAnswersAndAdvance();
      }
    },
    [revealLocalAnswersAndAdvance, screen],
  );

  const handleStartLocalGame = () => {
    audioEngine.playClickTone();
    stopPreviewIfActive();
    setHostedPin(null);
    hostedPinRef.current = null;
    setReturnToHostLobby(false);

    const compiled = compileQuestions();
    if (compiled.length === 0) {
      window.alert('Please add at least one complete question in Questions!');
      return;
    }

    clearAdvanceTimeout();
    p1SelectedRef.current = null;
    p2SelectedRef.current = null;
    isRevealedRef.current = false;
    timeLeftRef.current = settings.questionTimeLimit;
    ropePosRef.current = 50;

    setActiveQuestions(compiled);
    setCurrentQIndex(0);
    setRopePosition(50);
    setP1Stats({ correct: 0, wrong: 0 });
    setP2Stats({ correct: 0, wrong: 0 });
    setP1SelectedIdx(null);
    setP2SelectedIdx(null);
    setIsRevealed(false);
    setP1Feedback('idle');
    setP2Feedback('idle');
    setReadyCount(settings.readyTimeLimit);

    audioEngine.stopTickingSound();
    audioEngine.startBgm(settings.bgmTrack, settings.bgmVolume);
    setScreen('ready');
  };

  // Ready Screen Countdown Effect (shared by Host Room & Local 1v1)
  useEffect(() => {
    if (screen !== 'ready') return;
    if (readyCount <= 0) {
      timeLeftRef.current = settings.questionTimeLimit;
      setTimeLeft(settings.questionTimeLimit);
      if (hostedPinRef.current) {
        setRoomPhase('question');
        setScreen('host-game');
      } else {
        setScreen('game');
      }
      return;
    }
    const timer = setTimeout(() => {
      setReadyCount((c) => c - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [readyCount, screen, settings.questionTimeLimit]);

  // Question Countdown Timer Effect (shared by Host Room & Local 1v1)
  useEffect(() => {
    if ((screen !== 'game' && screen !== 'host-game') || isRevealed) return;

    const interval = setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);

      if (next <= 9 && next > 0) {
        audioEngine.playTickTone(next <= 3);
        audioEngine.startUrgentTick(() => timeLeftRef.current <= 3);
      }
      if (next <= 0) {
        clearInterval(interval);
        audioEngine.stopTickingSound();
        if (screen === 'host-game') {
          revealHostAnswersAndAdvance();
        } else {
          revealLocalAnswersAndAdvance();
        }
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      audioEngine.stopTickingSound();
    };
  }, [
    screen,
    isRevealed,
    currentQIndex,
    revealHostAnswersAndAdvance,
    revealLocalAnswersAndAdvance,
  ]);

  // Keyboard Controls during Local 1v1 Game Screen
  useEffect(() => {
    if (screen !== 'game') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = String(e.key).toLowerCase();
      const isNumpad = e.location === 3;

      if (p1SelectedRef.current === null) {
        const set1 = KEY_SETS[p1.keySet];
        if (set1.isNumpad === isNumpad && key in set1.mapping) {
          handleSelectLocalOption(1, set1.mapping[key]);
          return;
        }
      }
      if (p2SelectedRef.current === null) {
        const set2 = KEY_SETS[p2.keySet];
        if (set2.isNumpad === isNumpad && key in set2.mapping) {
          handleSelectLocalOption(2, set2.mapping[key]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, p1.keySet, p2.keySet, handleSelectLocalOption]);

  const currentQuestion = activeQuestions[currentQIndex];

  return (
    <MotionConfig reducedMotion="user">
      <CanvasBackground theme={activeTheme.id} />

      <div className="relative z-10 min-h-screen w-full flex flex-col pb-20">
        <GameTopBar
          activeTheme={activeTheme}
          isMuted={isMuted}
          hostedPin={hostedPin}
          onCycleTheme={handleCycleTheme}
          onToggleMute={handleToggleMute}
          onLogoClick={() => {
            if (screen !== 'game' && screen !== 'host-game' && screen !== 'player-controller') {
              handleNavigate(returnToHostLobby && hostedPin ? 'host-lobby' : 'home');
            }
          }}
        />

        <main className="flex-1 w-full flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.985 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col flex-1 w-full"
            >
              {screen === 'home' && (
                <HomeScreen
                  questionCount={validQuestionCount}
                  team1Name={team1Name}
                  team2Name={team2Name}
                  team1Emoji={p1.emoji}
                  team2Emoji={p2.emoji}
                  onHostRoom={handleHostRoom}
                  onJoinRoom={() => {
                    setJoinError(null);
                    handleNavigate('join');
                  }}
                  onNavigate={(next) => {
                    setReturnToHostLobby(false);
                    handleNavigate(next);
                  }}
                  onStartLocalGame={handleStartLocalGame}
                />
              )}

            {screen === 'host-lobby' && hostedPin && (
              <HostLobbyScreen
                pin={hostedPin}
                players={roomPlayers}
                team1Name={team1Name}
                team2Name={team2Name}
                questionCount={validQuestionCount}
                onStartMatch={handleStartHostMatch}
                onLoadSamples={() => {
                  audioEngine.playClickTone();
                  setCategories(createSampleCategories());
                }}
                onNavigate={(next) => {
                  setReturnToHostLobby(true);
                  handleNavigate(next);
                }}
                onCloseRoom={handleCloseHostRoom}
              />
            )}

            {screen === 'host-game' && hostedPin && currentQuestion && (
              <HostGameScreen
                pin={hostedPin}
                question={currentQuestion}
                roundNumber={currentQIndex + 1}
                totalQuestions={activeQuestions.length}
                timeLeft={timeLeft}
                questionTimeLimit={settings.questionTimeLimit}
                ropePosition={ropePosition}
                lastImpulse={lastImpulse}
                players={roomPlayers}
                team1Name={team1Name}
                team2Name={team2Name}
                isRevealed={isRevealed}
                onEndRoom={endHostMatch}
              />
            )}

            {screen === 'join' && (
              <JoinScreen
                initialPin={initialUrlPin}
                errorMessage={joinError}
                onJoin={handleJoinRoomSubmit}
                onBack={() => handleNavigate('home')}
              />
            )}

            {screen === 'player-controller' && (
              <PlayerControllerScreen
                playerId={myPlayerId}
                snapshot={playerSnapshot}
                selectedOptionIdx={mySelectedOptionIdx}
                onSelectOption={handlePlayerSelectOption}
                onLeave={handlePlayerLeave}
              />
            )}

            {screen === 'setup-player' && (
              <PlayerSetupScreen
                p1={p1}
                p2={p2}
                onChangeP1={setP1}
                onChangeP2={setP2}
                onBack={() => handleNavigate('home')}
              />
            )}

            {screen === 'setup-questions' && (
              <QuestionsSetupScreen
                categories={categories}
                questionTimeLimit={settings.questionTimeLimit}
                onChangeTimeLimit={(seconds) =>
                  setSettings((prev) => ({ ...prev, questionTimeLimit: seconds }))
                }
                onChangeCategories={setCategories}
                onResetCategoryCount={(count) =>
                  setCategories(createDefaultCategories(count))
                }
                onLoadSamples={() => setCategories(createSampleCategories())}
                onPlayClick={() => audioEngine.playClickTone()}
                onBack={() =>
                  handleNavigate(
                    returnToHostLobby && hostedPin ? 'host-lobby' : 'home',
                  )
                }
              />
            )}

            {screen === 'setup-ready' && (
              <SettingsSetupScreen
                settings={settings}
                isPreviewingBgm={isPreviewingBgm}
                onChangeSettings={handleChangeSettings}
                onTogglePreview={handleTogglePreview}
                onBack={() =>
                  handleNavigate(
                    returnToHostLobby && hostedPin ? 'host-lobby' : 'home',
                  )
                }
              />
            )}

            {screen === 'ready' && (
              <ReadyScreen
                roundNumber={currentQIndex + 1}
                countdown={readyCount}
                animationType={settings.readyAnimation}
              />
            )}

            {screen === 'game' && currentQuestion && (
              <GameScreen
                question={currentQuestion}
                questionIndex={currentQIndex}
                totalQuestions={activeQuestions.length}
                timeLeft={timeLeft}
                questionTimeLimit={settings.questionTimeLimit}
                ropePosition={ropePosition}
                lastImpulse={lastImpulse}
                p1={p1}
                p2={p2}
                p1SelectedIdx={p1SelectedIdx}
                p2SelectedIdx={p2SelectedIdx}
                isRevealed={isRevealed}
                p1Feedback={p1Feedback}
                p2Feedback={p2Feedback}
                onSelectOption={handleSelectLocalOption}
              />
            )}

            {screen === 'summary' && (
              <>
                <ConfettiOverlay theme={activeTheme.id} />
                <SummaryScreen
                  winnerText={winnerText}
                  ropePosition={ropePosition}
                  matchResult={
                    ropePosition < 50
                      ? 'team1'
                      : ropePosition > 50
                        ? 'team2'
                        : 'tie'
                  }
                  p1={{ ...p1, name: team1Name }}
                  p2={{ ...p2, name: team2Name }}
                  team1Pullers={
                    hostedPin
                      ? roomPlayers
                          .filter((pl) => pl.team === 1)
                          .map((pl) => ({ id: pl.id, name: pl.name, emoji: pl.emoji }))
                      : undefined
                  }
                  team2Pullers={
                    hostedPin
                      ? roomPlayers
                          .filter((pl) => pl.team === 2)
                          .map((pl) => ({ id: pl.id, name: pl.name, emoji: pl.emoji }))
                      : undefined
                  }
                  p1Stats={p1Stats}
                  p2Stats={p2Stats}
                  onReplay={() => {
                    if (hostedPin) {
                      setRoomPhase('lobby');
                      handleNavigate('host-lobby');
                    } else {
                      handleNavigate('home');
                    }
                  }}
                  onPlayClick={() => audioEngine.playClickTone()}
                />
              </>
            )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <Footer />
    </MotionConfig>
  );
};

export default App;
