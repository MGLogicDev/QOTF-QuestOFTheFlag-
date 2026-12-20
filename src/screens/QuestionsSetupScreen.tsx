import React, { useState } from 'react';
import {
  Reorder,
  motion,
  useDragControls,
  useReducedMotion,
} from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  GripVertical,
  Layers,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ExpandableCard } from '../components/motion/ExpandableCard';
import { PullToRefresh } from '../components/motion/PullToRefresh';
import { SuccessCheckmark } from '../components/motion/SuccessCheckmark';
import { TactileButton } from '../components/motion/TactileButton';
import { Tooltip } from '../components/motion/Tooltip';
import { createEmptyQuestion } from '../data/constants';
import type { CategoryDraft, QuestionDraft } from '../types/game';

interface QuestionsSetupScreenProps {
  categories: CategoryDraft[];
  questionTimeLimit: number;
  onChangeTimeLimit: (seconds: number) => void;
  onChangeCategories: (next: CategoryDraft[]) => void;
  onResetCategoryCount: (count: number) => void;
  onLoadSamples: () => void;
  onPlayClick: () => void;
  onBack: () => void;
}

interface SortableQuestionCardProps {
  question: QuestionDraft;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onChange: (next: QuestionDraft) => void;
  onDelete: () => void;
}

const SortableQuestionCard: React.FC<SortableQuestionCardProps> = ({
  question,
  index,
  isExpanded,
  onToggleExpand,
  onChange,
  onDelete,
}) => {
  const dragControls = useDragControls();
  const prefersReducedMotion = useReducedMotion();

  const updateOption = (optIdx: number, val: string) => {
    const nextOpts = [...question.options] as [string, string, string, string];
    nextOpts[optIdx] = val;
    onChange({ ...question, options: nextOpts });
  };

  return (
    <Reorder.Item
      value={question}
      dragListener={false}
      dragControls={dragControls}
      layout
      whileDrag={
        prefersReducedMotion
          ? undefined
          : {
              scale: 1.05,
              zIndex: 50,
              boxShadow: '0 22px 44px rgba(0, 0, 0, 0.48)',
            }
      }
      transition={{
        layout: { type: 'spring', stiffness: 450, damping: 32 },
        scale: { type: 'spring', stiffness: 500, damping: 28 },
      }}
      className="relative rounded-card bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-4 will-change-transform"
    >
      {/* Question Header Row */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          data-drag-handle
          onPointerDown={(e) => dragControls.start(e)}
          aria-label="Drag to reorder question"
          className="cursor-grab active:cursor-grabbing text-[var(--text-muted)] hover:text-[var(--text-bright)] p-1 rounded-md touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left py-1"
        >
          <span className="truncate font-medium text-[var(--text-bright)]">
            {question.text.trim() || `Question ${index + 1}`}
          </span>
          <motion.span
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="text-[var(--text-muted)] shrink-0"
          >
            <ChevronDown className="w-4 h-4" />
          </motion.span>
        </button>

        <Tooltip content="Delete question" align="right">
          <TactileButton
            variant="danger"
            onClick={onDelete}
            aria-label="Delete question"
            className="p-2"
          >
            <Trash2 className="w-4 h-4" />
          </TactileButton>
        </Tooltip>
      </div>

      {/* Smooth 350ms ease-out Card Expansion */}
      <ExpandableCard isOpen={isExpanded}>
        <div className="pt-4 flex flex-col gap-4">
          <input
            type="text"
            aria-label="Question text"
            placeholder="Question text..."
            value={question.text}
            onChange={(e) => onChange({ ...question, text: e.target.value })}
            className="w-full"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {question.options.map((opt, optIdx) => (
              <input
                key={optIdx}
                type="text"
                aria-label={`Option ${optIdx + 1}`}
                placeholder={`Option ${optIdx + 1}`}
                value={opt}
                onChange={(e) => updateOption(optIdx, e.target.value)}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <CheckCircle2 className="w-4 h-4 text-[#86efac]" aria-hidden="true" />
              <span>Answer</span>
              <select
                aria-label="Correct option"
                value={question.correct}
                onChange={(e) =>
                  onChange({ ...question, correct: parseInt(e.target.value, 10) })
                }
                className="py-1.5 px-3 text-sm"
              >
                <option value={0}>Option 1</option>
                <option value={1}>Option 2</option>
                <option value={2}>Option 3</option>
                <option value={3}>Option 4</option>
              </select>
            </label>
          </div>
        </div>
      </ExpandableCard>
    </Reorder.Item>
  );
};

export const QuestionsSetupScreen: React.FC<QuestionsSetupScreenProps> = ({
  categories,
  questionTimeLimit,
  onChangeTimeLimit,
  onChangeCategories,
  onResetCategoryCount,
  onLoadSamples,
  onPlayClick,
  onBack,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [catCountInput, setCatCountInput] = useState<number>(categories.length);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    categories.forEach((cat) =>
      cat.questions.forEach((q) => {
        map[q.id] = true;
      }),
    );
    return map;
  });
  const [showAppliedCheck, setShowAppliedCheck] = useState(false);

  const flashSuccess = () => {
    setShowAppliedCheck(true);
    setTimeout(() => setShowAppliedCheck(false), 1400);
  };

  const handleApplyCategories = () => {
    onPlayClick();
    const hasContent = categories.some((c) =>
      c.questions.some((q) => q.text.trim() !== ''),
    );
    const msg = hasContent
      ? 'Updating categories will erase existing questions. Continue?'
      : 'Reset categories to the selected count?';
    if (!window.confirm(msg)) return;
    const clamped = Math.min(5, Math.max(1, catCountInput || 1));
    setCatCountInput(clamped);
    onResetCategoryCount(clamped);
    flashSuccess();
  };

  const handleLoadSamplesClick = () => {
    onPlayClick();
    onLoadSamples();
    setCatCountInput(2);
    flashSuccess();
  };

  const handlePullRefresh = () => {
    // Expand all question cards and validate draft state on pull-to-refresh
    const next: Record<string, boolean> = {};
    categories.forEach((c) => c.questions.forEach((q) => (next[q.id] = true)));
    setExpandedIds(next);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const addQuestionToCategory = (catId: string) => {
    onPlayClick();
    const newQ = createEmptyQuestion();
    setExpandedIds((prev) => ({ ...prev, [newQ.id]: true }));
    onChangeCategories(
      categories.map((c) =>
        c.id === catId ? { ...c, questions: [...c.questions, newQ] } : c,
      ),
    );
  };

  const updateCategoryName = (catId: string, name: string) => {
    onChangeCategories(
      categories.map((c) => (c.id === catId ? { ...c, name } : c)),
    );
  };

  const reorderCategoryQuestions = (catId: string, nextQuestions: QuestionDraft[]) => {
    onChangeCategories(
      categories.map((c) =>
        c.id === catId ? { ...c, questions: nextQuestions } : c,
      ),
    );
  };

  const updateQuestion = (catId: string, qId: string, nextQ: QuestionDraft) => {
    onChangeCategories(
      categories.map((c) =>
        c.id === catId
          ? {
              ...c,
              questions: c.questions.map((q) => (q.id === qId ? nextQ : q)),
            }
          : c,
      ),
    );
  };

  const deleteQuestion = (catId: string, qId: string) => {
    onPlayClick();
    onChangeCategories(
      categories.map((c) =>
        c.id === catId
          ? { ...c, questions: c.questions.filter((q) => q.id !== qId) }
          : c,
      ),
    );
  };

  return (
    <div className="flex flex-col flex-1 items-center w-full py-6 px-4 max-h-screen">
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="unified-panel w-full max-w-4xl p-6 sm:p-8 flex flex-col gap-6 max-h-[88vh]"
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <TactileButton variant="subtle" onClick={onBack} aria-label="Back to Home">
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </TactileButton>

          <div className="flex items-center gap-2.5">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--accent-light)] tracking-wide">
              Questions
            </h2>
            {showAppliedCheck && <SuccessCheckmark size={22} label="Updated" />}
          </div>

          <Tooltip content="Load sample questions" position="bottom" align="right">
            <TactileButton
              variant="icon"
              onClick={handleLoadSamplesClick}
              aria-label="Load sample questions"
            >
              <Wand2 className="w-4 h-4 text-[var(--accent-main)]" />
            </TactileButton>
          </Tooltip>
        </div>

        {/* Consolidated Settings Toolbar (merged Time Limit + Category Count) */}
        <div className="flex flex-wrap items-end gap-5 pb-4 border-b border-[var(--border-subtle)]">
          <label className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
              <Timer className="w-4 h-4" aria-hidden="true" />
              Time (s)
            </span>
            <input
              type="number"
              min={5}
              max={30}
              value={questionTimeLimit}
              onChange={(e) =>
                onChangeTimeLimit(
                  Math.min(30, Math.max(5, Number(e.target.value) || 8)),
                )
              }
              className="w-24"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
              <Layers className="w-4 h-4" aria-hidden="true" />
              Categories
            </span>
            <input
              type="number"
              min={1}
              max={5}
              value={catCountInput}
              onChange={(e) => setCatCountInput(Number(e.target.value) || 1)}
              className="w-24"
            />
          </label>

          <TactileButton variant="secondary" onClick={handleApplyCategories}>
            <RefreshCw className="w-4 h-4" />
            <span>Apply</span>
          </TactileButton>
        </div>

        {/* Scrollable Categories List with Pull-to-Refresh (0.35 physical resistance) */}
        <PullToRefresh
          onRefresh={handlePullRefresh}
          className="flex-1 min-h-0 px-3"
        >
          <div className="flex flex-col gap-8 py-2">
            {categories.map((cat, catIdx) => (
              <div key={cat.id} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    aria-label={`Category ${catIdx + 1} name`}
                    placeholder={`Category ${catIdx + 1}`}
                    value={cat.name}
                    onChange={(e) => updateCategoryName(cat.id, e.target.value)}
                    className="font-subheading text-lg font-semibold bg-transparent border-0 border-b border-[var(--border-subtle)] rounded-none px-1 py-1 focus:border-[var(--accent-main)] focus:shadow-none w-56 sm:w-72"
                  />

                  <TactileButton
                    variant="secondary"
                    onClick={() => addQuestionToCategory(cat.id)}
                    className="py-2 px-3.5 text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Question</span>
                  </TactileButton>
                </div>

                {/* Card-Like Drag-to-Reorder List */}
                <Reorder.Group
                  axis="y"
                  values={cat.questions}
                  onReorder={(next) => reorderCategoryQuestions(cat.id, next)}
                  className="flex flex-col gap-3"
                >
                  {cat.questions.map((q, qIdx) => (
                    <SortableQuestionCard
                      key={q.id}
                      question={q}
                      index={qIdx}
                      isExpanded={expandedIds[q.id] ?? true}
                      onToggleExpand={() => toggleExpand(q.id)}
                      onChange={(nextQ) => updateQuestion(cat.id, q.id, nextQ)}
                      onDelete={() => deleteQuestion(cat.id, q.id)}
                    />
                  ))}
                </Reorder.Group>
              </div>
            ))}
          </div>
        </PullToRefresh>
      </motion.section>
    </div>
  );
};
