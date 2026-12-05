/**
 * @file login.e2e.js
 * @description Teste ponta a ponta do fluxo de validação e autenticação no frontend.
 */

const assert = require('node:assert/strict')
const {Builder, By, until} = require('selenium-webdriver')

const baseUrl = (
  process.env.E2E_FRONTEND_URL || 'http://localhost:5173'
).replace(/\/+$/, '')

const email = process.env.E2E_LOGIN_EMAIL || 'admin@ifrs.edu.br'
const password = process.env.E2E_LOGIN_PASSWORD || '123456'

/**
 * Executa o cenário ponta a ponta de login válido e inválido no frontend.
 * @async
 * @returns {Promise<void>} Conclui após validar o dashboard ou encerra o driver em caso de falha.
 * @throws {Error} Propaga uma falha de navegação, validação ou autenticação.
 */
async function runLoginE2E() {
  // Inicia o navegador
  let driver = await new Builder().forBrowser('chrome').build()

  try {
    // Abre a aplicação no navegador
    await driver.get(`${baseUrl}/login`)

    await driver.findElement(By.css('button[type="submit"]')).click()

    const validationErrors = await driver.wait(async () => {
      const errors = await driver.findElements(
        By.css('[data-slot="field-error"]'),
      )
      return errors.length === 2 ? errors : false
    }, 10000)

    const validationMessages = await Promise.all(
      validationErrors.map(error => error.getText()),
    )

    assert.ok(validationMessages.some(message => message.includes('e-mail')))
    assert.ok(validationMessages.some(message => message.includes('senha')))

    const emailField = await driver.findElement(By.id('email'))
    const passwordField = await driver.findElement(By.id('password'))
    await emailField.sendKeys(email)
    await passwordField.sendKeys(`${password}-incorreta`)
    await driver.findElement(By.css('button[type="submit"]')).click()

    const invalidCredentials = await driver.wait(
      until.elementLocated(
        By.xpath(
          "//*[@role='alert' and (contains(., 'Credenciais inválidas') or contains(., 'credenciais inválidas') or contains(., 'Login inválido'))]",
        ),
      ),
      10000,
    )
    assert.match(await invalidCredentials.getText(), /Credenciais inválidas\./)

    await passwordField.clear()
    await passwordField.sendKeys(password)
    await driver.findElement(By.css('button[type="submit"]')).click()

    await driver.wait(until.urlIs(`${baseUrl}/`), 15000)
    const dashboardHeading = await driver.wait(
      until.elementLocated(
        By.xpath("//h1[normalize-space()='Dashboard administrativo']"),
      ),
      15000,
    )
    assert.equal(await dashboardHeading.getText(), 'Dashboard administrativo')
    console.log('✅ Login concluído com sucesso!')
  } finally {
    await driver.quit()
  }
}

runLoginE2E().catch(error => {
  console.error('⚠️ Login falhou:', error)
  process.exitCode = 1
})
