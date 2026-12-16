import { CategoryIcon } from "@/components/docko/category-icon";
import { useState } from "react";
import { Check, ChevronsUpDown, HelpCircle, X } from "lucide-react";
import type { LogCategory } from "@/lib/docko";
import { categoryColorMap } from "@/lib/docko";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";

type Props = {
  value: string | null;           // selected category id
  onChange: (id: string | null, category: LogCategory | null) => void;
  categories: LogCategory[];
  disabled?: boolean;
};

function CategoryInfoPanel({ category }: { category: LogCategory }) {
  const colors = categoryColorMap[category.color] ?? categoryColorMap["gray"]!;
  return (
    <div
      className={cn(
        "mt-2 rounded-2xl border p-3 text-sm space-y-0.5",
        colors.softBg,
        colors.border,
      )}
    >
      <div className="flex items-center gap-1.5">
        <CategoryIcon icon={category.icon} className="size-4" />
        <span className={cn("font-semibold text-sm", colors.text)}>
          {category.name}
        </span>
        {category.requires_photos && (
          <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-warning-foreground bg-warning-soft border border-warning/30 rounded-full px-2 py-0.5">
            Photos required
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {category.description}
      </p>
    </div>
  );
}

export function CategorySelector({ value, onChange, categories, disabled }: Props) {
  const [showInfo, setShowInfo] = useState(false);
  const [open, setOpen] = useState(false);
  const selected = categories.find((c) => c.id === value) ?? null;

  return (
    <div className="space-y-2">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold">Category</span>
          <span className="text-[11px] text-destructive font-semibold">Required</span>
        </div>
      <Dialog open={showInfo} onOpenChange={setShowInfo}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="press flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            aria-label="What is a Category?"
          >
            <HelpCircle className="size-3.5" />
            <span className="hidden sm:inline">What is a Category?</span>
          </button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px] rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="size-5 text-primary" />
              What is a Category?
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-4 pt-2">
            <p>
              <strong className="text-foreground">Categories</strong> help Docko organise your
              activity logs and make it easier for students, mentors and teams to understand
              what type of work was completed. 
            </p>
            <p>
              Select the category that best describes today's activity. Some categories may require
              you to upload photographic evidence.
            </p>
            <div className="grid gap-2 pt-2">
              {categories.slice(0, 3).map((cat) => (
                <div key={cat.id} className="flex items-center gap-2 text-xs border border-border/50 rounded-xl p-2 bg-muted/20">
                  <CategoryIcon icon={cat.icon} className="size-4" />
                  <div>
                    <p className="font-semibold text-foreground">{cat.name}</p>
                    <p className="text-[10px]">{cat.description}</p>
                  </div>
                </div>
              ))}
              {categories.length > 3 && (
                <p className="text-center text-xs text-muted-foreground italic mt-1">
                  ...and more!
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "w-full justify-between rounded-xl font-normal h-12 text-left",
              !selected && "text-muted-foreground"
            )}
          >
            {selected ? (
              <div className="flex items-center gap-2 truncate">
                <CategoryIcon icon={selected.icon} className="size-4" />
                <span className="truncate">{selected.name}</span>
                {selected.requires_photos && (
                  <span className="ml-1 size-1.5 rounded-full bg-warning shrink-0" title="Photos required" />
                )}
              </div>
            ) : (
              "Select category..."
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[200px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search categories..." />
            <CommandList>
              <CommandEmpty>No category found.</CommandEmpty>
              <CommandGroup>
                {categories.map((cat) => {
                  return (
                    <CommandItem
                      key={cat.id}
                      value={cat.name}
                      onSelect={() => {
                        onChange(cat.id === value ? null : cat.id, cat.id === value ? null : cat);
                        setOpen(false);
                      }}
                      className="flex items-center gap-2 py-2"
                    >
                      <CategoryIcon icon={cat.icon} className="size-4" />
                      <span className="flex-1 truncate">{cat.name}</span>
                      {cat.requires_photos && (
                        <span className="text-[10px] uppercase tracking-wider text-warning-foreground bg-warning-soft px-1.5 py-0.5 rounded-full">
                          Photos req.
                        </span>
                      )}
                      <Check
                        className={cn(
                          "ml-auto h-4 w-4 shrink-0",
                          value === cat.id ? "opacity-100" : "opacity-0"
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected category description */}
      {selected && <CategoryInfoPanel category={selected} />}
    </div>
  );
}
