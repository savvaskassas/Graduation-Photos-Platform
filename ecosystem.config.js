module.exports = {
  apps: [
    {
      name: 'backend-api',
      script: './dist/main.js',
      env: {
        NODE_ENV: 'production',
      },
      env_development: {
        NODE_ENV: 'development',
      },
      // Process management
      instances: 'max',
      exec_mode: 'cluster',
      max_memory_restart: '500M',
      // Graceful shutdown
      kill_timeout: 30000, // 30 seconds for graceful shutdown
      // Restart policy
      min_uptime: '10s',
      max_restarts: 5,
      autorestart: true,
      // Logging
      out_file: 'logs/out.log',
      err_file: 'logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      // Environment file
      env_file: '.env',
    },
  ],
};
