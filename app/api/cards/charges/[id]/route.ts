import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getDefaultUserId } from "@/lib/default-user"

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const userId = await getDefaultUserId()

    const charge = await prisma.creditCardCharge.findFirst({
      where: {
        id: params.id,
        userId,
      },
    })

    if (!charge) {
      return NextResponse.json({ error: "Consumo no encontrado" }, { status: 404 })
    }

    // Si el consumo forma parte de un plan en cuotas, eliminamos TODAS las cuotas
    // asociadas a esa compra (mismo usuario, tarjeta, fecha de compra y "base" de descripción).
    const desc = charge.description || "CONSUMO TARJETA"
    const match = desc.match(/^(.*)\s+\((\d+)\/(\d+)\)$/)

    let baseDescription = desc
    if (match) {
      baseDescription = match[1].trim()
    }

    await prisma.creditCardCharge.deleteMany({
      where: {
        userId,
        cardId: charge.cardId,
        purchaseDate: charge.purchaseDate,
        description: {
          startsWith: baseDescription,
        },
      },
    })

    return NextResponse.json({ message: "Consumo y cuotas asociadas eliminados correctamente" })
  } catch (error) {
    console.error("Error deleting credit card charge:", error)
    return NextResponse.json(
      { error: "Error al eliminar consumo de tarjeta" },
      { status: 500 },
    )
  }
}

