module.exports = {
  apps: [
    {
      name: "trulyderma",
      cwd: "/home/admin/apps/trulyderma/releases/v1",
      script: "node_modules/.bin/next",
      args: "start -p 3000",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "700M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        UPLOAD_DIR: "/home/admin/apps/trulyderma/shared/uploads",
      },
    },
  ],
};
