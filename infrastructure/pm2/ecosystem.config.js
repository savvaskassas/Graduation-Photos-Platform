module.exports = {
  apps: [
    {
      name: 'graduation-photos-backend',
      script: 'npx',
      args: 'tsx src/server.ts',
      cwd: '/home/ubuntu/graduation-photos-backend',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: 5000,
      kill_timeout: 5000,
      env: {
        NODE_ENV: 'production',
        PORT: 5000
      },
      error_file: '/home/ubuntu/graduation-photos-backend/logs/pm2-error.log',
      out_file: '/home/ubuntu/graduation-photos-backend/logs/pm2-out.log',
      log_file: '/home/ubuntu/graduation-photos-backend/logs/pm2-combined.log',
      time: true,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'graduation-photos-worker',
      script: 'npx',
      args: 'tsx src/workers/photo-processing.worker.ts',
      cwd: '/home/ubuntu/graduation-photos-backend',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: 5000,
      kill_timeout: 10000,
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/home/ubuntu/graduation-photos-backend/logs/worker-error.log',
      out_file: '/home/ubuntu/graduation-photos-backend/logs/worker-out.log',
      log_file: '/home/ubuntu/graduation-photos-backend/logs/worker-combined.log',
      time: true,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};
