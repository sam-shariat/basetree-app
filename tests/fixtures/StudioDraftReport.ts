import type { NextApiRequest, NextApiResponse } from "next";
import { writeFileSync } from "node:fs";
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (process.env.NODE_ENV === "production" || req.method !== "POST") return res.status(404).end();
  const width = Number(req.body?.width);
  if (![1440,1024,768,390,320].includes(width)) return res.status(400).end();
  writeFileSync(`/tmp/basetree-studio-qa-${["assistant", "legacy", "agent", "public", "activity"].includes(req.body?.view) ? `${req.body.view}-` : ""}${width}.json`, JSON.stringify(req.body));
  return res.status(200).json({ ok: true });
}
