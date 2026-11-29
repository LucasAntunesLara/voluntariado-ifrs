const path = require('node:path')
const process = require('node:process')

require('dotenv').config({
  path: [
    path.resolve(process.cwd(), 'service/.env'),
    path.resolve(process.cwd(), '.env'),
  ],
})

if (!process.env.DATABASE_URL) {
  const {DB_HOST, DB_USER, DB_PASSWORD, DB_DATABASE, DB_PORT} = process.env

  if (!DB_HOST || !DB_USER || !DB_DATABASE) {
    throw new Error(
      'Configure DATABASE_URL em service/.env ou informe DB_HOST, DB_USER e DB_DATABASE.',
    )
  }

  const credentials = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD || '')}`
  const port = DB_PORT || '3306'
  process.env.DATABASE_URL = `mysql://${credentials}@${DB_HOST}:${port}/${DB_DATABASE}`
}

const {PrismaClient} = require('@prisma/client')

const db = new PrismaClient()

module.exports = db
