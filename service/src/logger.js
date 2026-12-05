const winston = require('winston')
const os = require('node:os')

const baseFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({stack: true}), // mostra o stack trace em erros
)

const devConsoleFormat = winston.format.combine(
  baseFormat,
  winston.format.colorize({all: true}),
  winston.format.printf(info => {
    const {timestamp, level, message, ...meta} = info
    return `[${timestamp}] ${level}: ${message} ${
      Object.keys(meta).length ? JSON.stringify(meta) : ''
    }`
  }),
)

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  transports: [
    new winston.transports.Console({
      format:
        process.env.NODE_ENV === 'development'
          ? devConsoleFormat
          : winston.format.json(),
    }),
    new winston.transports.File({
      filename: 'logs/app.log',
      format: winston.format.json(),
      eol: os.EOL + os.EOL,
      level: 'info',
      maxsize: 5 * 1024 * 1024,
      maxFiles: 3,
    }),
  ],
})

module.exports = {logger}
