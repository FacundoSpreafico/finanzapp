"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, CreditCard as CreditCardIcon, Plus, Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface CreditCardSummary {
  id: string
  name: string
  last4: string
  creditLimit: number
  closingDay: number
  dueDay: number
  currentStatementTotal: number
  totalPending: number
}

interface CreditCardDetail {
  id: string
  name: string
  last4: string
  creditLimit: number
  closingDay: number
  dueDay: number
}

interface CreditCardCharge {
  id: string
  description: string | null
  amount: number
  purchaseDate: string
  statementYear: number
  statementMonth: number
}

interface PendingInstallment {
  description: string
  purchaseDate: string
  cuotasTotales: number
  valorCuota: number
  cuotasPendientes: number
  saldoPendiente: number
}

export function CardsSection() {
  const [cards, setCards] = useState<CreditCardSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [selectedCardDetail, setSelectedCardDetail] = useState<{
    card: CreditCardDetail
    currentStatementTotal: number
    totalPending: number
    currentStatementCharges: CreditCardCharge[]
    pendingInstallments: PendingInstallment[]
  } | null>(null)

  const [newCard, setNewCard] = useState({
    name: "",
    last4: "",
    creditLimit: "",
    closingDay: "1",
    dueDay: "10",
  })
  const [savingCard, setSavingCard] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)

  const [newCharge, setNewCharge] = useState({
    description: "",
    amount: "",
    purchaseDate: new Date().toISOString().split("T")[0],
    installments: "1",
  })
  const [savingCharge, setSavingCharge] = useState(false)
  const [chargeError, setChargeError] = useState<string | null>(null)

  const fetchCards = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/cards")
      if (!response.ok) {
        throw new Error("Error al cargar tarjetas")
      }
      const data = await response.json()
      setCards(data.cards || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido")
    } finally {
      setLoading(false)
    }
  }

  const fetchCardDetail = async (cardId: string) => {
    try {
      setSelectedCardId(cardId)
      const response = await fetch(`/api/cards/${cardId}`)
      if (!response.ok) {
        throw new Error("Error al cargar detalle de tarjeta")
      }
      const data = await response.json()
      setSelectedCardDetail(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido")
    }
  }

  useEffect(() => {
    fetchCards()
  }, [])

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault()
    setCardError(null)

    const creditLimit = Number.parseFloat(newCard.creditLimit || "0")
    const closingDay = Number.parseInt(newCard.closingDay || "1", 10)
    const dueDay = Number.parseInt(newCard.dueDay || "10", 10)

    if (!newCard.name || !newCard.last4 || !creditLimit) {
      setCardError("Completá nombre, últimos 4 dígitos y límite.")
      return
    }

    setSavingCard(true)
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: newCard.name,
          last4: newCard.last4,
          creditLimit,
          closingDay,
          dueDay,
        }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || "Error al crear tarjeta")
      }

      setNewCard({
        name: "",
        last4: "",
        creditLimit: "",
        closingDay: "1",
        dueDay: "10",
      })
      await fetchCards()
    } catch (e) {
      setCardError(e instanceof Error ? e.message : "Error desconocido")
    } finally {
      setSavingCard(false)
    }
  }

  const handleCreateCharge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCardId) return

    setChargeError(null)
    const amount = Number.parseFloat(newCharge.amount || "0")
    if (!amount || amount <= 0) {
      setChargeError("El monto debe ser mayor a 0.")
      return
    }

    const installments = Number.parseInt(newCharge.installments || "1", 10)
    const safeInstallments = isNaN(installments) || installments <= 0 ? 1 : installments

    try {
      setSavingCharge(true)
      const response = await fetch(`/api/cards/${selectedCardId}/charges`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: newCharge.description || "CONSUMO TARJETA",
          amount,
          purchaseDate: newCharge.purchaseDate,
          installments: safeInstallments,
        }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || "Error al registrar gasto en tarjeta")
      }

      setNewCharge({
        description: "",
        amount: "",
        purchaseDate: new Date().toISOString().split("T")[0],
        installments: "1",
      })

      await fetchCards()
      await fetchCardDetail(selectedCardId)
    } catch (e) {
      setChargeError(e instanceof Error ? e.message : "Error desconocido")
    } finally {
      setSavingCharge(false)
    }
  }

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 2,
    }).format(value)

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800">
        <p className="text-slate-600 dark:text-slate-300">Cargando tarjetas...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-2">Error: {error}</p>
          <Button variant="outline" onClick={fetchCards}>
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-slate-900 to-slate-600 dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
              Mis tarjetas
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-lg">
              Registrá consumos y controlá tus resúmenes
            </p>
          </div>
        </div>

        {/* New card form */}
        <Card className="border-0 shadow-md bg-white dark:bg-slate-800 dark:border-slate-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Agregar nueva tarjeta
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <form
              onSubmit={handleCreateCard}
              className="flex flex-col gap-3 md:flex-row md:items-end md:gap-4"
            >
              <div className="flex-1">
                <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nombre
                </Label>
                <Input
                  value={newCard.name}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Ej: CABAL, VISA banco X"
                  className="mt-1 bg-white dark:bg-slate-700"
                  disabled={savingCard}
                />
              </div>
              <div>
                <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Últimos 4
                </Label>
                <Input
                  value={newCard.last4}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, last4: e.target.value }))
                  }
                  placeholder="1234"
                  maxLength={4}
                  className="mt-1 w-24 bg-white dark:bg-slate-700"
                  disabled={savingCard}
                />
              </div>
              <div>
                <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Límite
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newCard.creditLimit}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, creditLimit: e.target.value }))
                  }
                  placeholder="0.00"
                  className="mt-1 w-32 bg-white dark:bg-slate-700"
                  disabled={savingCard}
                />
              </div>
              <div>
                <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Cierre (día)
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="28"
                  value={newCard.closingDay}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, closingDay: e.target.value }))
                  }
                  className="mt-1 w-20 bg-white dark:bg-slate-700"
                  disabled={savingCard}
                />
              </div>
              <div>
                <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Vencimiento (día)
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="28"
                  value={newCard.dueDay}
                  onChange={(e) =>
                    setNewCard((prev) => ({ ...prev, dueDay: e.target.value }))
                  }
                  className="mt-1 w-24 bg-white dark:bg-slate-700"
                  disabled={savingCard}
                />
              </div>
              <div className="md:self-stretch flex items-end">
                <Button
                  type="submit"
                  className="w-full md:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
                  disabled={savingCard}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {savingCard ? "Guardando..." : "Agregar tarjeta"}
                </Button>
              </div>
            </form>
            {cardError && (
              <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                <AlertCircle className="h-3 w-3 mt-0.5" />
                <p>{cardError}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cards Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const used = card.totalPending
            const percentUsed =
              card.creditLimit > 0
                ? Math.min((Math.abs(used) / card.creditLimit) * 100, 100)
                : 0

            return (
              <Card
                key={card.id}
                className="border-0 shadow-xl hover:shadow-2xl transition-all duration-300 overflow-hidden cursor-pointer"
                onClick={() => fetchCardDetail(card.id)}
              >
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <Badge variant="secondary" className="bg-white/20 text-white border-0">
                      Crédito
                    </Badge>
                    <CreditCardIcon className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold">{card.name}</h3>
                    <p className="text-sm opacity-90">**** {card.last4}</p>
                    <p className="text-xs opacity-80">
                      {(() => {
                        const today = new Date()
                        const closingThisMonth = new Date(
                          today.getFullYear(),
                          today.getMonth(),
                          card.closingDay,
                        )
                        const nextClosing =
                          today <= closingThisMonth
                            ? closingThisMonth
                            : new Date(
                                today.getFullYear(),
                                today.getMonth() + 1,
                                card.closingDay,
                              )

                        const dueThisMonth = new Date(
                          today.getFullYear(),
                          today.getMonth(),
                          card.dueDay,
                        )
                        const nextDue =
                          today <= dueThisMonth
                            ? dueThisMonth
                            : new Date(
                                today.getFullYear(),
                                today.getMonth() + 1,
                                card.dueDay,
                              )

                        const closingLabel = nextClosing.toLocaleDateString("es-AR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                        const dueLabel = nextDue.toLocaleDateString("es-AR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })

                        return `Cierra el ${closingLabel} · Vence el ${dueLabel}`
                      })()}
                    </p>
                  </div>
                </div>
                <CardContent className="p-6 bg-white dark:bg-slate-800">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        Consumo resumen actual
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(card.currentStatementTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        Saldo pendiente total
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(card.totalPending)}
                      </span>
                    </div>
                    {card.creditLimit > 0 && (
                      <>
                        <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                          <span>Límite: {formatCurrency(card.creditLimit)}</span>
                          <span>Usado: {percentUsed.toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                          <div
                            className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${percentUsed}%` }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Selected card detail + quick charge */}
        {selectedCardDetail && (
          <Card className="border-0 shadow-xl bg-white dark:bg-slate-800 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>
                  Detalle de {selectedCardDetail.card.name} ****{" "}
                  {selectedCardDetail.card.last4}
                </span>
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  Consumo resumen actual:{" "}
                  <span className="font-semibold">
                    {formatCurrency(selectedCardDetail.currentStatementTotal)}
                  </span>
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleCreateCharge}
                className="flex flex-col gap-3 md:flex-row md:items-end md:gap-4"
              >
                <div className="flex-1">
                  <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Descripción
                  </Label>
                  <Input
                    value={newCharge.description}
                    onChange={(e) =>
                      setNewCharge((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Ej: Supermercado, combustible..."
                    className="mt-1 bg-white dark:bg-slate-700"
                    disabled={savingCharge}
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Monto
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newCharge.amount}
                    onChange={(e) =>
                      setNewCharge((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    className="mt-1 w-32 bg-white dark:bg-slate-700"
                    disabled={savingCharge}
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Cuotas
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    max="36"
                    value={newCharge.installments}
                    onChange={(e) =>
                      setNewCharge((prev) => ({ ...prev, installments: e.target.value }))
                    }
                    className="mt-1 w-20 bg-white dark:bg-slate-700"
                    disabled={savingCharge}
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Fecha compra
                  </Label>
                  <Input
                    type="date"
                    value={newCharge.purchaseDate}
                    onChange={(e) =>
                      setNewCharge((prev) => ({ ...prev, purchaseDate: e.target.value }))
                    }
                    className="mt-1 bg-white dark:bg-slate-700"
                    disabled={savingCharge}
                  />
                </div>
                <div className="md:self-stretch flex items-end">
                  <Button
                    type="submit"
                    className="w-full md:w-auto bg-red-600 hover:bg-red-700 text-white"
                    disabled={savingCharge}
                  >
                    {savingCharge ? "Guardando..." : "Registrar gasto"}
                  </Button>
                </div>
              </form>
              {chargeError && (
                <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                  <AlertCircle className="h-3 w-3 mt-0.5" />
                  <p>{chargeError}</p>
                </div>
              )}

              <div className="mt-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Consumos del próximo resumen
                  </h3>
                  <span className="text-xs md:text-sm text-slate-600 dark:text-slate-300">
                    Total a pagar:&nbsp;
                    <span className="font-semibold">
                      {formatCurrency(selectedCardDetail.currentStatementTotal)}
                    </span>
                  </span>
                </div>
                {selectedCardDetail.currentStatementCharges.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No hay consumos registrados para este resumen.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedCardDetail.currentStatementCharges.map((charge) => (
                      <div
                        key={charge.id}
                        className="flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30 px-3 py-2 text-sm"
                      >
                        <div className="space-y-1">
                          <p className="font-medium text-slate-800 dark:text-slate-100">
                            {charge.description || "CONSUMO TARJETA"}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(charge.purchaseDate).toLocaleDateString("es-AR")}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {formatCurrency(charge.amount)}
                          </span>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30"
                                title="Eliminar consumo"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Eliminar consumo</AlertDialogTitle>
                                <AlertDialogDescription>
                                  ¿Estás seguro de que querés eliminar este consumo de
                                  tarjeta? Esta acción no se puede deshacer.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-red-600 hover:bg-red-700"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch(
                                        `/api/cards/charges/${charge.id}`,
                                        { method: "DELETE" },
                                      )
                                      if (!res.ok) {
                                        const body = await res.json().catch(() => ({}))
                                        throw new Error(
                                          body.error || "Error al eliminar consumo",
                                        )
                                      }
                                      await fetchCards()
                                      if (selectedCardId) {
                                        await fetchCardDetail(selectedCardId)
                                      }
                                    } catch (e) {
                                      setChargeError(
                                        e instanceof Error
                                          ? e.message
                                          : "Error al eliminar consumo",
                                      )
                                    }
                                  }}
                                >
                                  Sí, eliminar consumo
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cuotas pendientes (detalle estilo tabla) */}
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Cuotas pendientes
                </h3>
                {selectedCardDetail.pendingInstallments.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No hay cuotas pendientes registradas.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-700">
                    <table className="min-w-full text-xs md:text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-900/40">
                        <tr className="text-left text-slate-500 dark:text-slate-400">
                          <th className="px-3 py-2">Fecha</th>
                          <th className="px-3 py-2">Descripción</th>
                          <th className="px-3 py-2 text-right">Cuotas pendientes</th>
                          <th className="px-3 py-2 text-right">Valor cuota</th>
                          <th className="px-3 py-2 text-right">Cuotas totales</th>
                          <th className="px-3 py-2 text-right">Saldo pendiente</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {selectedCardDetail.pendingInstallments.map((item, idx) => (
                          <tr key={`${item.description}-${item.purchaseDate}-${idx}`}>
                            <td className="px-3 py-2 text-slate-700 dark:text-slate-200">
                              {new Date(item.purchaseDate).toLocaleDateString("es-AR", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </td>
                            <td className="px-3 py-2 text-slate-700 dark:text-slate-200">
                              {item.description}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700 dark:text-slate-200">
                              {item.cuotasPendientes}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700 dark:text-slate-200">
                              {formatCurrency(item.valorCuota)}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700 dark:text-slate-200">
                              {item.cuotasTotales}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(item.saldoPendiente)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
