# Iron Jungle Commando

原创复古横版射击游戏原型：注册登录、闯关、检查点和通关数据保存到 Supabase。游戏场景与角色资源已经由图像生成工作流生成并放在 `public/assets`。

## 运行

```bash
npm install
npm run dev
```

打开 http://127.0.0.1:5173/ 进入游戏。

## Supabase

1. 在 Supabase 新建项目。
2. 打开 SQL Editor，执行 `supabase-schema.sql`。
3. 复制 `.env.example` 为 `.env`，填入：

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

4. 重启开发服务器。

如果没有配置 `.env`，应用会提供“本地演示”模式，便于先试玩；正式注册、登录和云端存档会在 Supabase 配置完成后启用。

## 操作

- 移动：方向键或 WASD
- 射击：空格或 J
- 跳跃：K 或 W/上方向键
- 失败或通关后：Enter 重新开始

## 数据

通关数据写入 `public.run_progress`：

- `user_id`
- `email`
- `stage`
- `best_score`
- `cleared`
- `lives`
- `last_checkpoint`
- `updated_at`
