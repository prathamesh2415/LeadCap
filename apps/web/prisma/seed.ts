/**
 * Seed first admin + demo user (idempotent).
 * Run: npm run db:seed -w @sepa/web
 *
 * Default admin (change after first login):
 *   email: admin@leadcap.local
 *   username: admin
 *   password: LeadCapAdmin!99
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function upsertUser(params: {
  email: string;
  username: string;
  password: string;
  role: string;
  name: string;
}) {
  const passwordHash = await hash(params.password, 12);
  const user = await prisma.user.upsert({
    where: { email: params.email },
    create: {
      email: params.email,
      username: params.username,
      passwordHash,
      name: params.name,
      role: params.role,
      subscription: {
        create: { status: "NONE", planCode: "RUPEERISK_99_MONTHLY", amountInr: 99 },
      },
    },
    update: {
      role: params.role,
      name: params.name,
    },
  });
  return user;
}

async function main() {
  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_SEED_PASSWORD) {
    console.log("Skipping default admin seed in production (set ADMIN_SEED_PASSWORD to opt in).");
    return;
  }

  const adminPassword =
    process.env.ADMIN_SEED_PASSWORD ?? "LeadCapAdmin!99";

  const admin = await upsertUser({
    email: "admin@leadcap.local",
    username: "admin",
    password: adminPassword,
    role: "ADMIN",
    name: "RupeeRisk Admin",
  });

  if (process.env.NODE_ENV !== "production") {
    const start = new Date();
    const end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);
    await prisma.subscription.upsert({
      where: { userId: admin.id },
      create: {
        userId: admin.id,
        status: "ACTIVE",
        planCode: "RUPEERISK_99_MONTHLY",
        amountInr: 99,
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
      update: {
        status: "ACTIVE",
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
    });
  }

  await prisma.systemEvent.create({
    data: {
      level: "INFO",
      source: "db.seed",
      message: "Database seed completed",
      userId: admin.id,
      meta: { adminEmail: admin.email },
    },
  });

  console.log("Seed OK");
  console.log("  Admin login: admin / " + adminPassword);
  if (process.env.NODE_ENV !== "production") {
    console.log("  Admin Pro subscription: ACTIVE (local)");
  }
  console.log("  Change this password after first login.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
