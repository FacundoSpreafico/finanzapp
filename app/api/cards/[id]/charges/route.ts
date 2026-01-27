import { NextResponse, type NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getDefaultUserId } from "@/lib/default-user"

function computeStatementPeriod(purchaseDate: Date, closingDay: number) {
  const year = purchaseDate.getFullYear()
  const monthIndex = purchaseDate.getMonth()

  const closingThisMonth = new Date(year, monthIndex, closingDay)
  let statementDate: Date

  if (purchaseDate <= closingThisMonth) {
    statementDate = closingThisMonth
  } else {
    statementDate = new Date(year, monthIndex + 1, closingDay)
  }

  return {
    statementYear: statementDate.getFullYear(),
    statementMonth: statementDate.getMonth() + 1, // 1-12
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const userId = await getDefaultUserId()
    const { id } = params
    const body = await request.json()
    const { description, amount, purchaseDate, installments } = body

    if (typeof amount !== "number" || isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "El monto debe ser un número positivo" },
        { status: 400 },
      )
    }

    const card = await prisma.creditCard.findFirst({
      where: {
        id,
        userId,
      },
    })

    if (!card) {
      return NextResponse.json({ error: "Tarjeta no encontrada" }, { status: 404 })
    }

    const purchase = purchaseDate ? new Date(purchaseDate) : new Date()
    const { statementYear, statementMonth } = computeStatementPeriod(
      purchase,
      card.closingDay,
    )

    const totalInstallments =
      typeof installments === "number" && installments > 0 ? Math.floor(installments) : 1

    // Si es una sola cuota, comportamiento actual
    if (totalInstallments === 1) {
      const charge = await prisma.creditCardCharge.create({
        data: {
          description,
          amount,
          purchaseDate: purchase,
          statementYear,
          statementMonth,
          userId,
          cardId: card.id,
        },
      })
      return NextResponse.json(charge, { status: 201 })
    }

    // Distribuir el monto entre las cuotas (última cuota ajusta por redondeo)
    const rawInstallment = Math.round((amount / totalInstallments) * 100) / 100
    const chargesToCreate = []
    let accumulated = 0

    for (let i = 0; i < totalInstallments; i++) {
      let installmentAmount = rawInstallment
      if (i === totalInstallments - 1) {
        // última cuota = total - lo acumulado para evitar diferencias por centavos
        installmentAmount = Math.round((amount - accumulated) * 100) / 100
      }
      accumulated += installmentAmount

      const monthOffset = statementMonth - 1 + i
      const yearForInstallment = statementYear + Math.floor(monthOffset / 12)
      const monthForInstallment = (monthOffset % 12) + 1

      chargesToCreate.push({
        description:
          description && totalInstallments > 1
            ? `${description} (${i + 1}/${totalInstallments})`
            : description,
        amount: installmentAmount,
        purchaseDate: purchase,
        statementYear: yearForInstallment,
        statementMonth: monthForInstallment,
        userId,
        cardId: card.id,
      })
    }

    const createdCharges = await prisma.creditCardCharge.createMany({
      data: chargesToCreate,
    })

    return NextResponse.json(
      { created: createdCharges.count, installments: totalInstallments },
      { status: 201 },
    )
  } catch (error) {
    console.error("Error creating credit card charge:", error)
    return NextResponse.json(
      { error: "Error al registrar gasto en tarjeta" },
      { status: 500 },
    )
  }
}

