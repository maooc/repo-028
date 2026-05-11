import { PrismaClient, RoleCode } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('开始播种数据...');

  const hashedPassword = await bcrypt.hash('123456', 10);

  const roles = await prisma.roles.createMany({
    data: [
      { code: RoleCode.admin, name: '超级管理员' },
      { code: RoleCode.manager, name: '销售主管' },
      { code: RoleCode.sales, name: '销售员' },
    ],
    skipDuplicates: true,
  });

  console.log('角色数据创建完成');

  const adminRole = await prisma.roles.findUnique({
    where: { code: RoleCode.admin },
  });
  const managerRole = await prisma.roles.findUnique({
    where: { code: RoleCode.manager },
  });
  const salesRole = await prisma.roles.findUnique({
    where: { code: RoleCode.sales },
  });

  const users = await prisma.users.createMany({
    data: [
      {
        username: 'admin',
        password: hashedPassword,
        name: '系统管理员',
        email: 'admin@example.com',
        roleId: adminRole.id,
      },
      {
        username: 'manager1',
        password: hashedPassword,
        name: '张经理',
        email: 'manager1@example.com',
        roleId: managerRole.id,
      },
      {
        username: 'sales1',
        password: hashedPassword,
        name: '李销售',
        email: 'sales1@example.com',
        roleId: salesRole.id,
      },
      {
        username: 'sales2',
        password: hashedPassword,
        name: '王销售',
        email: 'sales2@example.com',
        roleId: salesRole.id,
      },
    ],
    skipDuplicates: true,
  });

  console.log('用户数据创建完成');

  const adminUser = await prisma.users.findUnique({
    where: { username: 'admin' },
  });

  await prisma.leads.createMany({
    data: [
      {
        name: '张三',
        phone: '13800138001',
        email: 'zhangsan@techcorp.com',
        company: '科技创新有限公司',
        position: '技术总监',
        source: '官网注册',
        description: '对企业级 SaaS 产品感兴趣，希望了解更多功能',
        createdById: adminUser.id,
      },
      {
        name: '李四',
        phone: '13800138002',
        email: 'lisi@finance.com',
        company: '稳健金融服务公司',
        position: '市场经理',
        source: 'SEM推广',
        description: '正在寻找客户管理系统，有明确预算',
        createdById: adminUser.id,
      },
      {
        name: '王五',
        phone: '13800138003',
        email: 'wangwu@edu.com',
        company: '未来教育集团',
        position: '校长',
        source: '老客户推荐',
        description: '需要管理学员咨询信息',
        createdById: adminUser.id,
      },
    ],
  });

  console.log('线索数据创建完成');

  console.log('播种完成!');
  console.log('');
  console.log('=== 测试账号 ===');
  console.log('管理员: admin / 123456');
  console.log('销售主管: manager1 / 123456');
  console.log('销售员: sales1 / 123456');
  console.log('销售员: sales2 / 123456');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
