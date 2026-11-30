import { readFile } from "node:fs/promises";
import { inspectNotes, renderRelease } from "../lib/releases/content.ts";

const [, , language = "en", file = "release-notes.json"] = process.argv;
if (language !== "en" && language !== "fr") throw new Error("Use en or fr for the email language.");
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const { notes, reason } = inspectNotes(JSON.parse(await readFile(file, "utf8")), version);
if (!notes) {
  console.log(JSON.stringify({ status: reason }));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(renderRelease(notes, language), null, 2));
}
