import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const items = await query(
    `SELECT * FROM category_rules ORDER BY priority ASC, id ASC`
  );
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const row = await queryOne(
      `INSERT INTO category_rules (match_field, match_type, keyword, target_type, category, priority, enabled, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        b.match_field || "note",
        b.match_type || "contains",
        String(b.keyword || "").trim(),
        b.target_type || "expense",
        String(b.category || "").trim(),
        Number(b.priority ?? 100),
        b.enabled !== false,
        b.note || null,
      ]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await query(`DELETE FROM category_rules WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
