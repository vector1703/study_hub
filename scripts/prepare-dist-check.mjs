import { cp, mkdir, rm, writeFile } from "node:fs/promises";

const staticOutput = ".vercel/output/static";
const distOutput = "dist";

await rm(distOutput, { recursive: true, force: true });
await mkdir(distOutput, { recursive: true });
await cp(staticOutput, distOutput, { recursive: true });

// TanStack Start serves the application through the generated server function.
// Keep a valid static entry point for tooling that only checks for a dist folder.
await writeFile(
  `${distOutput}/index.html`,
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Docko</title>
  </head>
  <body>
    <p>Docko is available through the application server.</p>
  </body>
</html>
`,
);