/**
 * @file volunteerModel.js
 * @description Camada de Model para operações de voluntários com Prisma.
 */

const db = require('../config/database')

class VolunteerModel {
  /**
   * Retorna as contas de voluntários com seus dados complementares e inscrições.
   * @returns {Promise<Array>} Lista de voluntários.
   */
  async findAll() {
    const [volunteers, registrations] = await Promise.all([
      db.volunteer.findMany({
        where: {user: {role: 'volunteer'}},
        include: {user: true},
        orderBy: {user: {name: 'asc'}},
      }),
      db.eventVolunteer.findMany({
        where: {
          OR: [{user_id: {not: null}}, {volunteer_id: {not: null}}],
        },
        include: {event: {select: {title: true}}},
        orderBy: {registered_at: 'desc'},
      }),
    ])

    const registrationsByUser = new Map()
    const registrationsByVolunteer = new Map()
    for (const registration of registrations) {
      const event = {
        eventTitle: registration.event.title,
        status: registration.status,
        registeredAt: registration.registered_at,
      }

      if (registration.user_id) {
        const userRegistrations =
          registrationsByUser.get(registration.user_id) || []
        userRegistrations.push(event)
        registrationsByUser.set(registration.user_id, userRegistrations)
      }

      if (registration.volunteer_id) {
        const volunteerRegistrations =
          registrationsByVolunteer.get(registration.volunteer_id) || []
        volunteerRegistrations.push(event)
        registrationsByVolunteer.set(
          registration.volunteer_id,
          volunteerRegistrations,
        )
      }
    }

    return volunteers.map(volunteer => ({
      id: volunteer.id,
      volunteerId: volunteer.id,
      userId: volunteer.user_id,
      name: volunteer.user.name,
      email: volunteer.user.email,
      role: volunteer.user.role,
      createdAt: volunteer.created_at,
      phone: volunteer.phone,
      courseOrAffiliation: volunteer.course_or_affiliation,
      events:
        registrationsByUser.get(volunteer.user_id) ||
        registrationsByVolunteer.get(volunteer.id) ||
        [],
    }))
  }

  /**
   * Busca um voluntário pelo ID.
   * @param {number} id - ID do voluntário.
   * @returns {Promise<Object|null>} Dados do voluntário ou null.
   */
  async findById(id) {
    const volunteer = await db.volunteer.findUnique({
      where: {id: Number(id)},
      include: {user: {select: {name: true, email: true}}},
    })
    if (!volunteer) return null

    return {
      id: volunteer.id,
      userId: volunteer.user_id,
      name: volunteer.user.name,
      email: volunteer.user.email,
      phone: volunteer.phone,
      course_or_affiliation: volunteer.course_or_affiliation,
      created_at: volunteer.created_at,
    }
  }

  /**
   * Busca o identificador do cadastro de voluntário associado a uma conta.
   * @param {number} userId - Identificador da conta do usuário.
   * @returns {Promise<{id: number}|null>} Identificador do cadastro ou null se não existir.
   */
  async findByUserId(userId) {
    return db.volunteer.findUnique({
      where: {user_id: Number(userId)},
      select: {id: true},
    })
  }

  /**
   * Busca um voluntário pelo e-mail.
   * @param {string} email - E-mail do voluntário.
   * @returns {Promise<Object|null>} Dados do voluntário ou null.
   */
  async findByEmail(email) {
    const volunteer = await db.volunteer.findFirst({
      where: {user: {email}},
      include: {user: {select: {name: true, email: true}}},
    })
    if (!volunteer) return null

    return {
      id: volunteer.id,
      userId: volunteer.user_id,
      name: volunteer.user.name,
      email: volunteer.user.email,
      phone: volunteer.phone,
      course_or_affiliation: volunteer.course_or_affiliation,
      created_at: volunteer.created_at,
    }
  }

  /**
   * Atualiza os dados de um voluntário pelo ID.
   * @param {number} id - ID do voluntário.
   * @param {Object} volunteerData - Novos dados do voluntário.
   * @returns {Promise<boolean>} True se atualizado com sucesso.
   */
  async update(id, {name, email, phone, courseOrAffiliation}) {
    return db.$transaction(async transaction => {
      const volunteer = await transaction.volunteer.findUnique({
        where: {id: Number(id)},
        select: {user_id: true},
      })
      if (!volunteer) return false

      await transaction.user.update({
        where: {id: volunteer.user_id},
        data: {name, email},
      })
      await transaction.volunteer.update({
        where: {id: Number(id)},
        data: {phone, course_or_affiliation: courseOrAffiliation},
      })
      return true
    })
  }

  /**
   * Elimina um voluntário pelo ID.
   * @param {number} id - ID do voluntário.
   * @returns {Promise<boolean>} True se eliminado com sucesso.
   */
  async delete(id) {
    const result = await db.volunteer.deleteMany({
      where: {id: Number(id)},
    })
    return result.count > 0
  }
}

module.exports = new VolunteerModel()
