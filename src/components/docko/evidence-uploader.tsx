import { useRef, useState, useEffect } from "react";
import { Camera, FileImage, Link as LinkIcon, X, Plus, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { embedTimestampInPhoto } from "@/lib/image-utils";
import type { LogCategory } from "@/lib/docko";

export type EvidenceItem =
  | { type: "start_photo"; file: File; preview: string }
  | { type: "end_photo"; file: File; preview: string }
  | { type: "screenshot"; file: File; preview: string }
  | { type: "link"; url: string; label: string };

type Props = {
  value: EvidenceItem[];
  onChange: (items: EvidenceItem[]) => void;
  category: LogCategory | null;
  /** If true, start+end photos are presented as required */
  requiresPhotos?: boolean;
};

function useFilePreview(file: File | null): string | null {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    let active = true;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (active && typeof e.target?.result === "string") setPreview(e.target.result);
    };
    reader.readAsDataURL(file);
    return () => { active = false; };
  }, [file]);
  return preview;
}

function PhotoSlot({
  label,
  hint,
  required,
  item,
  onCapture,
  onRemove,
}: {
  label: string;
  hint: string;
  required?: boolean;
  item?: EvidenceItem & { type: "start_photo" | "end_photo" | "screenshot" };
  onCapture: (file: File) => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = item?.preview ?? null;

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const watermarked = await embedTimestampInPhoto(file);
      onCapture(watermarked);
    } catch {
      onCapture(file);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">{label}</span>
        {required ? (
          <span className="text-[10px] text-destructive font-semibold">Required</span>
        ) : (
          <span className="text-[10px] text-muted-foreground">Optional</span>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground -mt-0.5">{hint}</p>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleChange} />
      {preview ? (
        <div className="relative overflow-hidden rounded-2xl bg-muted/20">
          <img src={preview} alt={label} className="h-28 w-full object-cover rounded-2xl" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
            <span className="rounded-lg bg-black/60 backdrop-blur-md px-2 py-0.5 text-[11px] font-medium text-white">{label}</span>
            <div className="flex gap-1">
              <Button type="button" size="sm" variant="secondary" onClick={() => ref.current?.click()}
                className="press h-7 px-2 rounded-xl text-xs bg-background/90 hover:bg-background text-foreground">
                Change
              </Button>
              <Button type="button" size="icon" variant="destructive" onClick={onRemove}
                className="press size-7 rounded-xl">
                <X className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => ref.current?.click()}
          className={cn(
            "sunken press grid h-28 w-full place-items-center rounded-2xl border border-dashed text-muted-foreground hover:bg-muted/10 transition-colors",
            required ? "border-warning/50" : "border-border",
          )}>
          <span className="flex flex-col items-center gap-1.5 text-xs">
            <Camera className="size-5 text-primary" />
            {label}
          </span>
        </button>
      )}
    </div>
  );
}

export function EvidenceUploader({ value, onChange, category, requiresPhotos }: Props) {
  const [addingLink, setAddingLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const screenshotRef = useRef<HTMLInputElement>(null);

  const startPhoto = value.find((i): i is EvidenceItem & { type: "start_photo" } => i.type === "start_photo");
  const endPhoto = value.find((i): i is EvidenceItem & { type: "end_photo" } => i.type === "end_photo");
  const screenshots = value.filter((i): i is EvidenceItem & { type: "screenshot" } => i.type === "screenshot");
  const links = value.filter((i): i is EvidenceItem & { type: "link" } => i.type === "link");

  function remove(predicate: (item: EvidenceItem) => boolean) {
    onChange(value.filter((i) => !predicate(i)));
  }

  async function addScreenshot(file: File) {
    let preview = "";
    try {
      const reader = new FileReader();
      preview = await new Promise<string>((res) => {
        reader.onload = (e) => res(e.target?.result as string);
        reader.readAsDataURL(file);
      });
    } catch {}
    onChange([...value, { type: "screenshot", file, preview }]);
  }

  async function setPhoto(type: "start_photo" | "end_photo", file: File) {
    let preview = "";
    try {
      const reader = new FileReader();
      preview = await new Promise<string>((res) => {
        reader.onload = (e) => res(e.target?.result as string);
        reader.readAsDataURL(file);
      });
    } catch {}
    const filtered = value.filter((i) => i.type !== type);
    onChange([...filtered, { type, file, preview }]);
  }

  function addLink() {
    if (!linkUrl.trim()) return;
    onChange([...value, { type: "link", url: linkUrl.trim(), label: linkLabel.trim() || linkUrl.trim() }]);
    setLinkUrl("");
    setLinkLabel("");
    setAddingLink(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Evidence</span>
        <span className="text-[11px] text-destructive font-semibold">Photo required</span>
      </div>

      {/* Mandatory single photo */}
      <div className="grid grid-cols-1 gap-3">
        <PhotoSlot
          label="Photo evidence"
          hint="Required to verify your activity"
          required={true}
          {...(startPhoto ? { item: startPhoto as any } : {})}
          onCapture={(file) => setPhoto("start_photo", file)}
          onRemove={() => remove((i) => i.type === "start_photo")}
        />
      </div>

      {/* Screenshots */}
      {screenshots.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {screenshots.map((item, i) => (
            <div key={i} className="relative overflow-hidden rounded-xl group">
              <img src={item.preview} alt="Screenshot" className="h-20 w-full object-cover rounded-xl" />
              <button
                type="button"
                onClick={() => {
                  const idx = value.indexOf(item);
                  onChange(value.filter((_, j) => j !== idx));
                }}
                className="absolute top-1 right-1 size-6 rounded-full bg-black/60 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Links */}
      {links.length > 0 && (
        <div className="space-y-1">
          {links.map((item, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2">
              <LinkIcon className="size-3.5 text-muted-foreground shrink-0" />
              <span className="flex-1 text-xs truncate">{item.label}</span>
              <button
                type="button"
                onClick={() => {
                  const idx = value.indexOf(item);
                  onChange(value.filter((_, j) => j !== idx));
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add evidence buttons */}
      <div className="flex flex-wrap gap-2">
        <input
          ref={screenshotRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await addScreenshot(file);
            if (screenshotRef.current) screenshotRef.current.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => screenshotRef.current?.click()}
          className="press flex items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors"
        >
          <FileImage className="size-3.5" />
          Add screenshot
        </button>
        <button
          type="button"
          onClick={() => setAddingLink(true)}
          className="press flex items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors"
        >
          <LinkIcon className="size-3.5" />
          Add link
        </button>
      </div>

      {/* Link input form */}
      {addingLink && (
        <div className="rounded-2xl border border-border bg-muted/30 p-3 space-y-2 rise">
          <Input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="rounded-xl h-8 text-xs"
            autoFocus
          />
          <Input
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
            placeholder="Label (optional)"
            className="rounded-xl h-8 text-xs"
          />
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={addLink} className="press rounded-xl h-7 text-xs gap-1">
              <Plus className="size-3" /> Add
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAddingLink(false)} className="press rounded-xl h-7 text-xs">
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Extract the start_photo and end_photo File objects from evidence items */
export function extractPhotos(evidence: EvidenceItem[]): {
  start_photo: File | null;
  end_photo: File | null;
  screenshots: File[];
} {
  return {
    start_photo: evidence.find((i): i is EvidenceItem & { type: "start_photo" } => i.type === "start_photo")?.file ?? null,
    end_photo:   evidence.find((i): i is EvidenceItem & { type: "end_photo"   } => i.type === "end_photo")?.file ?? null,
    screenshots: evidence.filter((i): i is EvidenceItem & { type: "screenshot" } => i.type === "screenshot").map((i) => i.file),
  };
}
