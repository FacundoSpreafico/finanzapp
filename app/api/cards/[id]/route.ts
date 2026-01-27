import { NextResponse, type NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getDefaultUserId } from "@/lib/default-user"

// Detalle de una tarjeta + cargos
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const userId = await getDefaultUserId()
    const { searchParams } = new URL(request.url)

    const now = new Date()
    const yearParam = searchParams.get("year")
    const monthParam = searchParams.get("month")
    const targetYear = yearParam ? parseInt(yearParam, 10) : now.getFullYear()
    const targetMonth = monthParam ? parseInt(monthParam, 10) : now.getMonth() + 1

    const card = await prisma.creditCard.findFirst({
      where: {
        id: params.id,
        userId,
      },
    })

    if (!card) {
      return NextResponse.json({ error: "Tarjeta no encontrada" }, { status: 404 })
    }

    const charges = await prisma.creditCardCharge.findMany({
      where: {
        cardId: card.id,
        userId,
      },
      orderBy: {
        purchaseDate: "desc",
      },
    })

    const currentStatementCharges = charges.filter(
      (c) => c.statementYear === targetYear && c.statementMonth === targetMonth,
    )

    const currentStatementTotal = currentStatementCharges.reduce(
      (sum, c) => sum + c.amount,
      0,
    )
    const totalPending = charges.reduce((sum, c) => sum + c.amount, 0)

    // Calcular cuotas pendientes por compra (nivel de detalle estilo "Cuotas pendientes")
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    type PendingInstallmentGroup = {
      description: string
      purchaseDate: string
      cuotasTotales: number
      valorCuota: number
      cuotasPendientes: number
      saldoPendiente: number
    }

    const pendingGroupsMap: Record<string, PendingInstallmentGroup> = {}

    for (const charge of charges) {
      const desc = charge.description || "CONSUMO TARJETA"

      // Intentar parsear "DESCRIPCION (i/n)"
      const match = desc.match(/^(.*)\s+\((\d+)\/(\d+)\)$/)
      let baseDescription = desc
      let installmentCount = 1

      if (match) {
        baseDescription = match[1].trim()
        installmentCount = Number.parseInt(match[3], 10) || 1
      }

      const purchaseDateStr = charge.purchaseDate.toISOString().split("T")[0]

      // Clave por compra + cantidad de cuotas
      const groupKey = `${baseDescription}|${purchaseDateStr}|${installmentCount}`

      const isFutureOrCurrentStatement =
        charge.statementYear > currentYear ||
        (charge.statementYear === currentYear && charge.statementMonth >= currentMonth)

      if (!pendingGroupsMap[groupKey]) {
        pendingGroupsMap[groupKey] = {
          description: baseDescription,
          purchaseDate: purchaseDateStr,
          cuotasTotales: installmentCount,
          valorCuota: charge.amount,
          cuotasPendientes: 0,
          saldoPendiente: 0,
        }
      }

      if (isFutureOrCurrentStatement) {
        pendingGroupsMap[groupKey].cuotasPendientes += 1
      }
    }

    // Calcular saldo pendiente por grupo
    Object.values(pendingGroupsMap).forEach((g) => {
      g.saldoPendiente = g.valorCuota * g.cuotasPendientes
    })

    const pendingInstallments = Object.values(pendingGroupsMap).filter(
      (g) => g.cuotasPendientes > 0,
    )

    return NextResponse.json({
      card,
      currentStatementTotal,
      totalPending,
      currentStatementCharges,
      pendingInstallments,
    })
  } catch (error) {
    console.error("Error fetching credit card detail:", error)
    return NextResponse.json(
      { error: "Error al obtener detalle de tarjeta" },
      { status: 500 },
    )
  }
}

