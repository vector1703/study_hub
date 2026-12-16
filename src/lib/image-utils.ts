import { format } from "date-fns";

export async function embedTimestampInPhoto(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result !== "string") {
        return reject(new Error("Failed to read file"));
      }

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Failed to get canvas context"));

        canvas.width = img.width;
        canvas.height = img.height;

        // Draw original image
        ctx.drawImage(img, 0, 0);

        // Configure text style
        // Size scales with image width, e.g. 3% of width, minimum 16px
        const fontSize = Math.max(16, Math.floor(img.width * 0.03));
        ctx.font = `bold ${fontSize}px sans-serif`;

        const timestamp = format(new Date(), "yyyy-MM-dd HH:mm:ss");
        const padding = fontSize * 0.8;

        // Measure text for background box
        const textMetrics = ctx.measureText(timestamp);
        const textWidth = textMetrics.width;
        const textHeight = fontSize; // Approximate

        const x = canvas.width - textWidth - padding * 2;
        const y = canvas.height - textHeight - padding * 2;

        // Draw semi-transparent background box
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.fillRect(x, y, textWidth + padding * 2, textHeight + padding * 2);

        // Draw text
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "top";
        ctx.fillText(timestamp, x + padding, y + padding);

        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Failed to create blob"));
            const newFile = new File([blob], file.name, {
              type: file.type || "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(newFile);
          },
          file.type || "image/jpeg",
          0.92, // quality
        );
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
