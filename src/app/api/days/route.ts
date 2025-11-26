import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../prisma/prisma";

export const config = { api: { bodyParser: false } };

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const weekId = searchParams.get("weekId")
      ? Number(searchParams.get("weekId"))
      : undefined;

    const q = searchParams.get("q") || ""; // пошук
    const subjectName = searchParams.get("subject") || "";
    const date = searchParams.get("date") || "";

    const days = await prisma.day.findMany({
      where: {
        ...(weekId ? { weekId } : {}),

        ...(date ? { date: new Date(date) } : {}),

        subjects: {
          some: {
            AND: [
              q
                ? {
                    OR: [
                      { name: { contains: q, mode: "insensitive" } },
                      { homework: { contains: q, mode: "insensitive" } },
                    ],
                  }
                : {},

              subjectName
                ? { name: { equals: subjectName, mode: "insensitive" } }
                : {},
            ],
          },
        },
      },

      include: {
        subjects: { orderBy: { order: "asc" } },
      },

      orderBy: { date: "asc" },
    });

    return NextResponse.json({ status: 200, data: days });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}

// POST /api/days
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    let weekId = body.weekId;
    if (!weekId) {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(startDate.getDate() + 5); // тиждень 6 днів
      const newWeek = await prisma.week.create({
        data: { start: startDate, end: endDate },
      });
      weekId = newWeek.id;
    }

    const createdDays = [];
    for (const day of body.days) {
      const newDay = await prisma.day.create({
        data: {
          date: new Date(day.date),
          dayOfWeek: day.dayOfWeek, // enum WeekDay
          week: { connect: { id: weekId } },
          subjects: {
            create: day.subjects.map((s: any, idx: number) => ({
              name: s.name,
              homework: s.homework ?? "",
              order: s.order ?? idx + 1,
            })),
          },
        },
        include: { subjects: true },
      });
      createdDays.push(newDay);
    }

    return NextResponse.json({ status: 201, data: createdDays, weekId });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}

// PATCH /api/days?id=1
export async function PATCH(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get("id");
    if (!idParam)
      return NextResponse.json({ error: "Day ID required" }, { status: 400 });

    const id = Number(idParam);
    const body = await req.json();

    const updatedDay = await prisma.day.update({
      where: { id },
      data: {
        date: body.date ? new Date(body.date) : undefined,
        dayOfWeek: body.dayOfWeek,
        subjects: body.subjects
          ? {
              deleteMany: {},
              create: body.subjects.map((s: any, idx: number) => ({
                name: s.name,
                homework: s.homework ?? "",
                order: s.order ?? idx + 1,
              })),
            }
          : undefined,
      },
      include: { subjects: true },
    });

    return NextResponse.json({ status: 200, data: updatedDay });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}

// DELETE /api/days?id=1
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get("id");
    if (!idParam)
      return NextResponse.json({ error: "Day ID required" }, { status: 400 });

    const id = Number(idParam);

    await prisma.subject.deleteMany({ where: { dayId: id } }); // видаляємо subjects
    await prisma.day.delete({ where: { id } });

    return NextResponse.json({ status: 200, deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 },
    );
  }
}
