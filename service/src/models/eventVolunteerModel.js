/**
 * @file eventVolunteerModel.js
 * @description Camada de Model para gerir as inscrições de voluntários em eventos.
 */

const db = require('../config/database')

const registrationOrder = {pending: 0, rejected: 1, approved: 2}

class EventVolunteerModel {
  /**
   * Remove a inscrição de um voluntário em um evento.
   * @param {number} eventId - ID do evento.
   * @param {number} volunteerId - ID do voluntário.
   * @returns {Promise<boolean>} True se removido com sucesso.
   */
  async delete(eventId, volunteerId) {
    const result = await db.eventVolunteer.deleteMany({
      where: {event_id: eventId, volunteer_id: volunteerId},
    })
    return result.count > 0
  }

  /**
   * Remove um vínculo de inscrição pelo identificador da inscrição e do evento.
   * @param {number} eventId - Identificador do evento.
   * @param {number} registrationId - Identificador do vínculo de inscrição.
   * @returns {Promise<boolean>} Indica se uma inscrição foi removida.
   */
  async deleteRegistration(eventId, registrationId) {
    const result = await db.eventVolunteer.deleteMany({
      where: {event_id: eventId, id: registrationId},
    })
    return result.count > 0
  }

  /**
   * Retorna a contagem atual de voluntários inscritos em um evento.
   * @param {number} eventId - ID do evento.
   * @returns {Promise<number>} Número total de inscritos.
   */
  async countByEvent(eventId) {
    return db.eventVolunteer.count({
      where: {event_id: eventId, status: 'approved'},
    })
  }

  /**
   * Cria ou reabre uma solicitação de participação, garantindo a capacidade do evento.
   * @param {number} eventId - Identificador do evento.
   * @param {number} userId - Identificador do usuário voluntário.
   * @returns {Promise<{id: number, eventId: number, status: 'pending'}>} Solicitação pendente criada.
   * @throws {Error} Com status 404 se o evento não existir ou 409 se não houver vaga
   * ou já existir uma solicitação/inscrição não recusada.
   */
  async createRequest(eventId, userId) {
    return db.$transaction(
      async transaction => {
        const event = await transaction.event.findUnique({
          where: {id: eventId},
          select: {id: true, max_volunteers: true},
        })
        if (!event) {
          const error = new Error('Evento não encontrado.')
          error.status = 404
          throw error
        }

        const confirmedCount = await transaction.eventVolunteer.count({
          where: {event_id: eventId, status: 'approved'},
        })
        if (confirmedCount >= event.max_volunteers) {
          const error = new Error(
            'Não há mais vagas disponíveis para este evento.',
          )
          error.status = 409
          throw error
        }

        const existingRequest = await transaction.eventVolunteer.findFirst({
          where: {event_id: eventId, user_id: userId},
          select: {id: true, status: true},
        })
        if (existingRequest && existingRequest.status !== 'rejected') {
          const error = new Error(
            'Você já possui uma solicitação ou inscrição para este evento.',
          )
          error.status = 409
          throw error
        }

        const request = existingRequest
          ? await transaction.eventVolunteer.update({
              where: {id: existingRequest.id},
              data: {status: 'pending', registered_at: new Date()},
              select: {id: true},
            })
          : await transaction.eventVolunteer.create({
              data: {event_id: eventId, user_id: userId, status: 'pending'},
              select: {id: true},
            })

        return {id: request.id, eventId, status: 'pending'}
      },
      {isolationLevel: 'Serializable'},
    )
  }

  /**
   * Registra a decisão administrativa para uma solicitação pendente.
   * @param {number} requestId - Identificador da solicitação.
   * @param {'approved'|'rejected'} decision - Decisão a aplicar.
   * @returns {Promise<{id: number, eventId: number, userId: number, status: string, capacityRejected: boolean}>}
   * Solicitação analisada; `capacityRejected` indica recusa automática por falta de vagas.
   * @throws {Error} Com status 404 se a solicitação/evento não existir ou 409 se a solicitação
   * já tiver sido analisada.
   */
  async reviewRequest(requestId, decision) {
    return db.$transaction(
      async transaction => {
        const request = await transaction.eventVolunteer.findFirst({
          where: {id: requestId, user_id: {not: null}},
          select: {
            id: true,
            event_id: true,
            user_id: true,
            status: true,
            event: {select: {id: true, max_volunteers: true}},
          },
        })
        if (!request) {
          const error = new Error('Solicitação não encontrada.')
          error.status = 404
          throw error
        }
        if (!request.event) {
          const error = new Error('Evento não encontrado.')
          error.status = 404
          throw error
        }
        if (request.status !== 'pending') {
          const error = new Error('Esta solicitação já foi analisada.')
          error.status = 409
          throw error
        }

        let status = decision
        if (decision === 'approved') {
          const confirmedCount = await transaction.eventVolunteer.count({
            where: {event_id: request.event_id, status: 'approved'},
          })
          if (confirmedCount >= request.event.max_volunteers) {
            status = 'rejected'
          }
        }

        await transaction.eventVolunteer.update({
          where: {id: requestId},
          data: {status},
        })

        return {
          id: request.id,
          eventId: request.event_id,
          userId: request.user_id,
          status,
          capacityRejected: decision === 'approved' && status === 'rejected',
        }
      },
      {isolationLevel: 'Serializable'},
    )
  }

  /**
   * Lista solicitações com dados do usuário e do evento para a área administrativa.
   * @returns {Promise<Array<Object>>} Solicitações ordenadas por estado e data de registro.
   */
  async findRequestsForAdmin() {
    const requests = await db.eventVolunteer.findMany({
      where: {user_id: {not: null}},
      include: {
        user: {select: {name: true, email: true}},
        event: {select: {title: true, date: true}},
      },
    })

    return requests
      .sort(
        (left, right) =>
          registrationOrder[left.status] - registrationOrder[right.status] ||
          right.registered_at - left.registered_at,
      )
      .map(request => ({
        id: request.id,
        eventId: request.event_id,
        userId: request.user_id,
        status: request.status,
        requestedAt: request.registered_at,
        userName: request.user.name,
        userEmail: request.user.email,
        eventTitle: request.event.title,
        eventDate: request.event.date,
      }))
  }

  /**
   * Lista as solicitações pertencentes a um usuário.
   * @param {number} userId - Identificador do usuário.
   * @returns {Promise<Array<Object>>} Solicitações do usuário, da mais recente para a mais antiga.
   */
  async findRequestsByUser(userId) {
    const requests = await db.eventVolunteer.findMany({
      where: {user_id: userId},
      include: {event: {select: {title: true}}},
      orderBy: {registered_at: 'desc'},
    })

    return requests.map(request => ({
      id: request.id,
      eventId: request.event_id,
      status: request.status,
      requestedAt: request.registered_at,
      eventTitle: request.event.title,
    }))
  }

  /**
   * Verifica se um voluntário já está inscrito em um evento específico.
   * @param {number} eventId - ID do evento.
   * @param {number} volunteerId - ID do voluntário.
   * @returns {Promise<Object|null>} Registo da inscrição ou null.
   */
  async findByEventAndVolunteer(eventId, volunteerId) {
    return db.eventVolunteer.findFirst({
      where: {event_id: eventId, volunteer_id: volunteerId},
    })
  }

  /**
   * Lista todos os voluntários inscritos em um evento.
   * @param {number} eventId - ID do evento.
   * @returns {Promise<Array>} Lista de voluntários.
   */
  async findVolunteersByEvent(eventId) {
    const registrations = await db.eventVolunteer.findMany({
      where: {event_id: eventId, status: 'approved'},
      include: {
        volunteer: {
          select: {
            id: true,
            phone: true,
            course_or_affiliation: true,
            user: {select: {id: true, name: true, email: true}},
          },
        },
        user: {select: {id: true, name: true, email: true}},
      },
      orderBy: {registered_at: 'asc'},
    })

    return registrations.map(registration => {
      const user = registration.user || registration.volunteer.user
      const volunteer = registration.volunteer
      return {
        registrationId: registration.id,
        id: volunteer ? volunteer.id : user.id,
        name: user.name,
        email: user.email,
        phone: registration.volunteer_id ? volunteer.phone : null,
        course_or_affiliation: registration.volunteer_id
          ? volunteer.course_or_affiliation
          : null,
        registered_at: registration.registered_at,
        status: registration.status,
      }
    })
  }
}

module.exports = new EventVolunteerModel()
