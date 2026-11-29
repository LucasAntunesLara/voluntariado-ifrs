const bcrypt = require('bcryptjs')
const process = require('node:process')
const db = require('../src/config/database')

const users = [
  {name: 'Admin', email: 'admin@ifrs.edu.br', role: 'admin'},
  {
    name: 'User 1',
    email: 'user1@gmail.com',
    role: 'volunteer',
    phone: '(54) 99900-0000',
    courseOrAffiliation: 'Comunidade Externa',
  },
  {
    name: 'Rick Sanchez',
    email: 'ricksanchez@gmail.com',
    role: 'volunteer',
    phone: '(54) 99911-2233',
    courseOrAffiliation: 'Análise e Desenvolvimento de Sistemas',
  },
  {
    name: 'Morty Smith',
    email: 'mortysmith@gmail.com',
    role: 'volunteer',
    phone: '(54) 99822-3344',
    courseOrAffiliation: 'Informática Para Internet',
  },
  {
    name: 'Evil Morty',
    email: 'evilmorty@gmail.com',
    role: 'volunteer',
    phone: '(54) 99733-4455',
    courseOrAffiliation: 'Comunidade Externa',
  },
  {
    name: 'Jerry Smith',
    email: 'jerrysmith@gmail.com',
    role: 'volunteer',
    phone: '(54) 99644-5566',
    courseOrAffiliation: 'Comunidade Externa',
  },
]

const events = [
  {
    title: 'Campanha de Doação de Sangue',
    description: 'Ação solidária em parceria com o Hemocentro Regional.',
    location: 'Campus Bento Gonçalves - Bloco B',
    date: new Date('2026-11-15T08:30:00'),
    max_volunteers: 30,
  },
  {
    title: 'Arrecadação de Alimentos',
    description: 'Mutirão de arrecadação para famílias carentes.',
    location: 'Praça Via Del Vino - Centro',
    date: new Date('2026-11-20T09:00:00'),
    max_volunteers: 15,
  },
  {
    title: 'Mutirão Ambiental no Campus',
    description: 'Plantio de mudas nativas.',
    location: 'Trilha Ecológica - Campus Bento Gonçalves',
    date: new Date('2026-12-05T13:30:00'),
    max_volunteers: 25,
  },
]

async function seed() {
  const password = await bcrypt.hash('123456', 10)
  const seededUsers = {}

  for (const user of users) {
    const savedUser = await db.user.upsert({
      where: {email: user.email},
      update: {
        name: user.name,
        role: user.role,
      },
      create: {
        name: user.name,
        email: user.email,
        password,
        role: user.role,
      },
    })
    seededUsers[user.email] = savedUser

    if (user.role === 'volunteer') {
      await db.volunteer.upsert({
        where: {user_id: savedUser.id},
        update: {
          phone: user.phone,
          course_or_affiliation: user.courseOrAffiliation,
        },
        create: {
          user_id: savedUser.id,
          phone: user.phone,
          course_or_affiliation: user.courseOrAffiliation,
        },
      })
    }
  }

  const savedEvents = []
  for (const event of events) {
    const existingEvent = await db.event.findFirst({
      where: {title: event.title},
      select: {id: true},
    })
    const savedEvent = existingEvent
      ? await db.event.update({where: {id: existingEvent.id}, data: event})
      : await db.event.create({data: event})
    savedEvents.push(savedEvent)
  }

  const registrations = [
    [0, 'ricksanchez@gmail.com'],
    [0, 'mortysmith@gmail.com'],
    [1, 'evilmorty@gmail.com'],
    [2, 'ricksanchez@gmail.com'],
    [2, 'jerrysmith@gmail.com'],
  ]
  for (const [eventIndex, email] of registrations) {
    const eventId = savedEvents[eventIndex].id
    const userId = seededUsers[email].id
    const existingRegistration = await db.eventVolunteer.findFirst({
      where: {event_id: eventId, user_id: userId},
      select: {id: true},
    })
    if (!existingRegistration) {
      await db.eventVolunteer.create({
        data: {event_id: eventId, user_id: userId},
      })
    }
  }
}

seed()
  .catch(error => {
    console.error('Falha ao executar os seeds do Prisma:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
