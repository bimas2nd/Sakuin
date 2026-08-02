import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [user] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        image: true,
        createdAt: true,
        updatedAt: true,
        password: true,
        accounts: {
          select: { provider: true },
        },
        _count: {
          select: { transactions: true, wallets: true },
        },
      },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id,
        date: { gte: startOfMonth },
      },
      _sum: { amount: true },
      _count: true,
    }),
  ]);

  if (!user) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  const [totalBalance, monthlyIncome, monthlyExpense] = await Promise.all([
    prisma.wallet.aggregate({
      where: { userId: session.user.id },
      _sum: { balance: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id,
        type: "income",
        date: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: session.user.id,
        type: "expense",
        date: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),
  ]);

  const hasPassword = !!user.password;
  const providers = user.accounts.map((a) => a.provider);

  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    hasPassword,
    providers,
    totalBalance: totalBalance._sum.balance ?? 0,
    monthlyIncome: monthlyIncome._sum.amount ?? 0,
    monthlyExpense: monthlyExpense._sum.amount ?? 0,
    _count: user._count,
  });
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, email, image } = body;

  if (email && email !== session.user.email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== session.user.id) {
      return NextResponse.json({ message: "Email is already taken" }, { status: 400 });
    }
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      ...(name !== undefined && { name }),
      ...(email !== undefined && { email }),
      ...(image !== undefined && { image }),
    },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(updated);
}
