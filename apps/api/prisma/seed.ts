/**
 * Deterministic seed: same data every run so e2e tests are stable.
 */
import { PrismaClient, GlobalRole, OrgRole, Plan } from '@prisma/client';
import { faker } from '@faker-js/faker';
import bcrypt from 'bcryptjs';

faker.seed(42);

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 seeding…');

  // Clean (FK cascades handle the rest)
  await prisma.event.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.orgMember.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  const demoOrg = await prisma.organization.create({
    data: { slug: 'demo-org', name: 'Demo Org', plan: Plan.PRO },
  });

  const demo = await prisma.user.create({
    data: {
      email: 'demo@alextod.dev',
      name: 'Demo User',
      passwordHash: await bcrypt.hash('demo1234', 10),
      emailVerifiedAt: new Date(),
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin@alextod.dev',
      name: 'Admin',
      passwordHash: await bcrypt.hash('admin1234', 10),
      globalRole: GlobalRole.ADMIN,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.orgMember.createMany({
    data: [
      { userId: demo.id, orgId: demoOrg.id, role: OrgRole.OWNER },
      { userId: admin.id, orgId: demoOrg.id, role: OrgRole.ADMIN },
    ],
  });

  // 50 fake users distributed across 8 fake orgs
  for (let o = 0; o < 8; o++) {
    const org = await prisma.organization.create({
      data: {
        slug: faker.helpers.slugify(faker.company.name()).toLowerCase() + '-' + o,
        name: faker.company.name(),
        plan: faker.helpers.arrayElement([Plan.FREE, Plan.PRO, Plan.ENTERPRISE]),
      },
    });

    for (let i = 0; i < 6; i++) {
      const u = await prisma.user.create({
        data: {
          email: faker.internet.email({ provider: `org${o}.test` }).toLowerCase(),
          name: faker.person.fullName(),
          passwordHash: await bcrypt.hash('password', 10),
          emailVerifiedAt: faker.datatype.boolean() ? new Date() : null,
        },
      });
      await prisma.orgMember.create({
        data: { userId: u.id, orgId: org.id, role: i === 0 ? OrgRole.OWNER : OrgRole.MEMBER },
      });

      const eventCount = faker.number.int({ min: 5, max: 25 });
      await prisma.event.createMany({
        data: Array.from({ length: eventCount }, () => ({
          orgId: org.id,
          userId: u.id,
          type: faker.helpers.arrayElement(['login', 'pageview', 'export', 'upgrade', 'api.call']),
          meta: { ip: faker.internet.ip(), ua: faker.internet.userAgent() },
          createdAt: faker.date.recent({ days: 30 }),
        })),
      });
    }
  }

  // Realistic events for demo org so charts are non-empty
  await prisma.event.createMany({
    data: Array.from({ length: 80 }, () => ({
      orgId: demoOrg.id,
      userId: demo.id,
      type: faker.helpers.arrayElement(['login', 'pageview', 'export', 'api.call']),
      createdAt: faker.date.recent({ days: 14 }),
    })),
  });

  console.log(`✅ seeded ${await prisma.user.count()} users across ${await prisma.organization.count()} orgs`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
