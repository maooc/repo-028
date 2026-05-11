# 销售线索分配与跟进管理系统 (MVP)

基于 NestJS + Prisma + PostgreSQL 的销售线索管理系统后端。

## 技术栈

- Node.js 20+
- NestJS 10
- Prisma ORM
- PostgreSQL 15
- JWT 认证
- Swagger API 文档

## 核心业务流程

```
运营/主管创建线索 → 进入公海 (pool)
    ↓
销售从公海领取 → 已分配 (assigned)
    ↓
销售添加跟进记录
    ↓
销售标记状态:
  - 已转客户 (converted) ← 终结状态，不可再修改
  - 无效 (invalid) ← 终结状态，需提供原因
  - 退回公海 (pool)

主管/管理员可查看全部线索和统计报表
```

## 数据表设计 (5 张表)

| 表名 | 说明 |
|------|------|
| `users` | 用户表 |
| `roles` | 角色表 |
| `leads` | 线索表 |
| `follow_up_records` | 跟进记录表 |
| `audit_logs` | 审计日志表 |

## 角色权限 (RBAC)

| 角色 | 权限 |
|------|------|
| `admin` (管理员) | 全部权限 |
| `manager` (主管) | 查看全部线索、创建线索、统计报表、审计日志 |
| `sales` (销售员) | 领取公海线索、操作自己的线索、添加跟进 |

## 线索状态机

```
pool (公海) → assigned (已分配) → converted (已转客户) [终结]
     ↓              ↓
     └──────────────┴──→ invalid (无效) [终结]
     ↓
     └── 退回公海 (从 assigned 可退回 pool)
```

**规则**:
- 只能领取 `pool` 状态的线索
- `converted` 和 `invalid` 是终结状态，不可再修改
- 标记为 `invalid` 时必须提供原因

## API 接口列表 (12 个)

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| POST | `/api/auth/login` | 登录 | 公开 |
| GET | `/api/auth/me` | 当前用户信息 | 登录 |
| GET | `/api/health` | 健康检查 | 公开 |
| POST | `/api/leads` | 创建线索 | admin/manager |
| GET | `/api/leads` | 线索列表 | 登录 (sales 只能看公海和自己的) |
| GET | `/api/leads/:id` | 线索详情 | 登录 |
| POST | `/api/leads/:id/claim` | 领取线索 | sales |
| POST | `/api/leads/:id/assign` | 转派线索 | 登录 |
| PUT | `/api/leads/:id/status` | 更新状态 | 登录 |
| POST | `/api/leads/:id/follow-ups` | 添加跟进 | 登录 |
| GET | `/api/stats/overview` | 统计概览 | admin/manager |
| GET | `/api/audit-logs` | 审计日志 | admin/manager |

## 快速开始

### Docker 单文件启动

镜像内会自动启动 PostgreSQL、执行 Prisma 迁移、按需写入种子数据，并把 `/app` 初始化为 Git 仓库。

```bash
docker build -t sales-management-system .
docker run -d -p 18028:3000 --name docker-question-028 sales-management-system
```

启动后可用健康检查和登录接口做 smoke test：

```bash
curl -fsS http://127.0.0.1:18028/api/health
curl -X POST http://127.0.0.1:18028/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'
```

也可以检查容器内任务初始现场：

```bash
docker exec docker-question-028 git status --short
docker exec docker-question-028 npm test
```

## 测试账号

| 用户名 | 密码 | 角色 |
|--------|------|------|
| admin | 123456 | 管理员 |
| manager1 | 123456 | 销售主管 |
| sales1 | 123456 | 销售员 |
| sales2 | 123456 | 销售员 |

## 验收流程示例

### 步骤 1: 用 admin 创建线索

```bash
# 1. 登录 admin 获取 token
curl -X POST http://127.0.0.1:18028/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'

# 2. 创建新线索 (使用返回的 access_token)
curl -X POST http://127.0.0.1:18028/api/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_token>" \
  -d '{
    "name": "赵六",
    "phone": "13900139000",
    "email": "zhaoliu@example.com",
    "company": "环球贸易有限公司",
    "position": "采购经理",
    "source": "展会获取",
    "description": "有明确采购需求，预算充足"
  }'
```

### 步骤 2: 用 sales1 登录并领取公海线索

```bash
# 1. 登录 sales1
curl -X POST http://127.0.0.1:18028/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"sales1","password":"123456"}'

# 2. 查看公海线索 (status=pool)
curl "http://127.0.0.1:18028/api/leads?status=pool" \
  -H "Authorization: Bearer <sales1_token>"

# 3. 领取线索 (假设线索 ID 是 1)
curl -X POST http://127.0.0.1:18028/api/leads/1/claim \
  -H "Authorization: Bearer <sales1_token>"
```

### 步骤 3: 新增一条跟进记录

```bash
curl -X POST http://127.0.0.1:18028/api/leads/1/follow-ups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <sales1_token>" \
  -d '{
    "content": "电话沟通，客户表示对产品功能很满意，约下周三下午2点演示",
    "contactType": "电话",
    "nextFollowUpAt": "2026-05-07T06:00:00.000Z"
  }'
```

### 步骤 4: 将线索转为 converted

```bash
curl -X PUT http://127.0.0.1:18028/api/leads/1/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <sales1_token>" \
  -d '{
    "status": "converted"
  }'
```

### 步骤 5: 用 manager 查询统计确认转化数量变化

```bash
# 1. 登录 manager1
curl -X POST http://127.0.0.1:18028/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"manager1","password":"123456"}'

# 2. 查看统计概览
curl http://127.0.0.1:18028/api/stats/overview \
  -H "Authorization: Bearer <manager1_token>"

# 3. 查看审计日志
curl http://127.0.0.1:18028/api/audit-logs \
  -H "Authorization: Bearer <manager1_token>"
```

## mockLeadSource 示例值

系统使用 `source` 字段标识线索来源，可使用以下值（Mock 数据）:

- `官网注册`
- `SEM推广`
- `老客户推荐`
- `展会获取`
- `电话营销`
- `社交媒体`
- `合作伙伴`

## 项目结构

```
src/
├── audit/              # 审计日志模块
├── auth/               # 认证模块
├── common/             # 公共装饰器、守卫、接口
├── follow-ups/         # 跟进记录模块
├── health/             # 健康检查模块
├── leads/              # 线索管理模块
│   ├── dto/
│   ├── leads-state-machine.service.ts  # 状态机
│   ├── leads.controller.ts
│   ├── leads.service.ts
│   └── leads.module.ts
├── prisma/             # Prisma 服务
├── stats/              # 统计模块
├── app.module.ts
└── main.ts

prisma/
├── schema.prisma       # 数据模型
└── seed.ts             # 测试数据
```

## 常用命令

```bash
# 开发模式
npm run start:dev

# 构建
npm run build

# 生产环境
npm run start:prod

# Prisma Studio (数据库可视化)
npx prisma studio

# 重新生成 Client
npx prisma generate

# 运行迁移
npx prisma migrate dev

# 查看数据库状态
npx prisma migrate status
```

## 环境变量

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/lead_management?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="24h"
PORT=3000
NODE_ENV=development
```

## 注意事项

1. **已转客户线索**: 一旦标记为 `converted`，状态不可再更改，也不能被领取
2. **无效线索**: 标记为 `invalid` 时必须提供 `invalidReason`
3. **权限隔离**: 销售员只能操作自己领取的线索和公海线索
4. **审计日志**: 所有关键操作（创建、领取、转派、转化、跟进）都会记录
