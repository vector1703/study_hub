import { CategoryIcon } from "@/components/docko/category-icon";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { LogCategory } from "@/lib/docko";

export type ContextualFields = {
  what_learned?: string;
  what_practiced?: string;
  what_challenged?: string;
  what_accomplished?: string;
  what_built?: string;
  approach_used?: string;
  attendees?: string;
  key_decisions?: string;
  next_topic?: string;
};

type FieldDef = {
  key: keyof ContextualFields;
  label: string;
  placeholder: string;
  required?: boolean;
};

const FIELDS_BY_SLUG: Record<string, FieldDef[]> = {
  learning: [
    { key: "what_learned",    label: "What did you learn?",       placeholder: "Key concepts, insights, or knowledge gained today..." },
    { key: "what_practiced",  label: "What did you practise?",    placeholder: "Exercises, implementations, or skills you worked on..." },
    { key: "what_challenged", label: "What challenged you?",      placeholder: "Difficult concepts, blockers, or things that need more time..." },
    { key: "what_accomplished", label: "What did you accomplish?", placeholder: "Milestones or outcomes from this session..." },
  ],
  technical: [
    { key: "what_built",      label: "What did you build / implement?", placeholder: "Features, systems, components, or code written..." },
    { key: "approach_used",   label: "Approach / method used",          placeholder: "How you approached the problem, tools or techniques used..." },
    { key: "what_challenged", label: "What challenged you?",            placeholder: "Bugs, blockers, or complex areas encountered..." },
  ],
  experiment: [
    { key: "what_accomplished", label: "Experiment objective",  placeholder: "What were you testing or trying to prove?" },
    { key: "what_learned",      label: "Observations / results", placeholder: "What did you observe or measure?" },
    { key: "what_challenged",   label: "Challenges / anomalies", placeholder: "Unexpected results or issues encountered..." },
  ],
  meeting: [
    { key: "attendees",      label: "Who attended?",         placeholder: "Team members, mentors, or stakeholders present..." },
    { key: "what_accomplished", label: "What was discussed?", placeholder: "Agenda items, topics, and key points covered..." },
    { key: "key_decisions",  label: "Key decisions / action items", placeholder: "Decisions made and next steps agreed upon..." },
  ],
  achievement: [
    { key: "what_accomplished", label: "What did you achieve?", placeholder: "Milestone, certification, completion, or breakthrough..." },
    { key: "what_learned",      label: "What made it possible?", placeholder: "Preparation, effort, or skills that led to this achievement..." },
  ],
  "team-activity": [
    { key: "attendees",       label: "Who participated?",     placeholder: "Team members involved..." },
    { key: "what_accomplished", label: "What was accomplished?", placeholder: "Deliverables, decisions, or activities completed..." },
    { key: "key_decisions",   label: "Key outcomes",           placeholder: "What did the team agree on or produce?" },
  ],
  documentation: [
    { key: "what_built",      label: "What was documented?",  placeholder: "Reports, READMEs, wikis, or docs created/updated..." },
    { key: "approach_used",   label: "Documentation scope",    placeholder: "Who is the audience? What system or process?" },
  ],
};

type Props = {
  category: LogCategory | null;
  value: ContextualFields;
  onChange: (fields: ContextualFields) => void;
};

export function ContextualLogFields({ category, value, onChange }: Props) {
  if (!category) return null;

  const fields = FIELDS_BY_SLUG[category.slug];
  if (!fields || fields.length === 0) return null;

  function handleChange(key: keyof ContextualFields, text: string) {
    onChange({ ...value, [key]: text });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CategoryIcon icon={category.icon} className="size-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">
          {category.name} details
        </span>
        <span className="text-[11px] text-muted-foreground">(optional)</span>
      </div>

      <div className="space-y-3">
        {fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`ctx-${field.key}`} className="text-xs font-medium">
              {field.label}
            </Label>
            <Textarea
              id={`ctx-${field.key}`}
              value={value[field.key] ?? ""}
              onChange={(e) => handleChange(field.key, e.target.value)}
              placeholder={field.placeholder}
              rows={2}
              className="rounded-2xl resize-y min-h-[52px] text-sm"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
