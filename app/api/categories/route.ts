import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    const categories = await prisma.category.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'asc' }
    });

    return NextResponse.json(categories, { status: 200 });
  } catch (error) {
    console.error("Error GET Categories:", error);
    return NextResponse.json({ message: "Gagal narik kategori." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    const body = await req.json();
    const { name, type } = body;

    if (!name || !type) {
      return NextResponse.json({ message: "Nama dan type kategori wajib diisi." }, { status: 400 });
    }

    if (!["expense", "income", "wallet", "wallet-type"].includes(type)) {
      return NextResponse.json({ message: "Type harus expense, income, wallet, atau wallet-type." }, { status: 400 });
    }

    const existing = await prisma.category.findFirst({
      where: { userId: session.user.id, name, type }
    });

    if (existing) {
      return NextResponse.json({ message: "Kategori udah ada." }, { status: 409 });
    }

    const category = await prisma.category.create({
      data: { userId: session.user.id, name, type }
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error("Error POST Category:", error);
    return NextResponse.json({ message: "Gagal nambah kategori." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Wajib login dulu bos!" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ message: "ID kategori diperlukan." }, { status: 400 });
    }

    const deleted = await prisma.category.deleteMany({
      where: { id, userId: session.user.id }
    });

    if (deleted.count === 0) {
      return NextResponse.json({ message: "Kategori gak ketemu." }, { status: 404 });
    }

    return NextResponse.json({ message: "Kategori berhasil dihapus." }, { status: 200 });
  } catch (error) {
    console.error("Error DELETE Category:", error);
    return NextResponse.json({ message: "Gagal hapus kategori." }, { status: 500 });
  }
}
