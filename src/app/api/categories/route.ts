import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type");
  const rows = type
    ? await query(`SELECT * FROM categories WHERE type = $1 ORDER BY name ASC`, [type])
    : await query(`SELECT * FROM categories ORDER BY type ASC, name ASC`);
  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  const b = await req.json();
  const row = await queryOne(
    `INSERT INTO categories (name, type, keywords, color) VALUES ($1,$2,$3,$4)
     ON CONFLICT (name, type) DO UPDATE SET keywords = EXCLUDED.keywords
     RETURNING *`,
    [String(b.name).trim(), b.type || "expense", String(b.keywords || ""), b.color || null]
  );
  return NextResponse.json(row, { status: 201 });
}
