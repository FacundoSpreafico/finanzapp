import { NextResponse, type NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getDefaultUserId } from "@/lib/default-user"

function getNextStatementPeriodFromNow(now: Date, closingDay: number) {
  const year = now.getFullYear()
  const monthIndex = now.getMonth()

  const closingThisMonth = new Date(year, monthIndex, closingDay)
  const nextClosing =
    now <= closingThisMonth
      ? closingThisMonth
      : new Date(year, monthIndex + 1, closingDay)

  return {
    year: nextClosing.getFullYear(),
    month: nextClosing.getMonth() + 1,
  }
}

// Devuelve todas las tarjetas con un resumen básico de consumos
export async function GET(request: NextRequest) {
  try {
    const userId = await getDefaultUserId()
    const { searchParams } = new URL(request.url)

    const now = new Date()

    const cards = await prisma.creditCard.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    })

    const charges = await prisma.creditCardCharge.findMany({
      where: { userId },
    })

    const cardsWithSummary = cards.map((card) => {
      const nextStatement = getNextStatementPeriodFromNow(now, card.closingDay)

      const cardCharges = charges.filter((c) => c.cardId === card.id)
      const currentStatementTotal = cardCharges
        .filter(
          (c) =>
            c.statementYear === nextStatement.year &&
            c.statementMonth === nextStatement.month,
        )
        .reduce((sum, c) => sum + c.amount, 0)

      const totalPending = cardCharges.reduce((sum, c) => sum + c.amount, 0)

      return {
        id: card.id,
        name: card.name,
        last4: card.last4,
        creditLimit: card.creditLimit,
        closingDay: card.closingDay,
        dueDay: card.dueDay,
        currentStatementTotal,
        totalPending,
        nextStatementYear: nextStatement.year,
        nextStatementMonth: nextStatement.month,
      }
    })

    return NextResponse.json({
      cards: cardsWithSummary,
    })
  } catch (error) {
    console.error("Error fetching credit cards:", error)
    return NextResponse.json(
      { error: "Error al obtener tarjetas de crédito" },
      { status: 500 },
    )
  }
}

// Crear nueva tarjeta
export async function POST(request: NextRequest) {
  try {
    const userId = await getDefaultUserId()
    const body = await request.json()
    const { name, last4, creditLimit, closingDay, dueDay } = body

    if (
      !name ||
      !last4 ||
      typeof creditLimit !== "number" ||
      typeof closingDay !== "number" ||
      typeof dueDay !== "number"
    ) {
      return NextResponse.json(
        { error: "Nombre, últimos 4 dígitos, límite, cierre y vencimiento son requeridos." },
        { status: 400 },
      )
    }

    if (closingDay < 1 || closingDay > 28 || dueDay < 1 || dueDay > 28) {
      return NextResponse.json(
        { error: "Los días de cierre y vencimiento deben estar entre 1 y 28." },
        { status: 400 },
      )
    }

    const card = await prisma.creditCard.create({
      data: {
        name: name.trim(),
        last4: last4.trim(),
        creditLimit,
        closingDay,
        dueDay,
        userId,
      },
    })

    return NextResponse.json(card, { status: 201 })
  } catch (error) {
    console.error("Error creating credit card:", error)
    return NextResponse.json(
      { error: "Error al crear tarjeta de crédito" },
      { status: 500 },
    )
  }
}

