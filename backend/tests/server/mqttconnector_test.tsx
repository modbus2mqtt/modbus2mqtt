import { EventEmitter } from 'events'
import { beforeEach, expect, test, vi } from 'vitest'
import { connect } from 'mqtt'
import { Config } from '../../src/server/config.js'
import { MqttConnector } from '../../src/server/mqttconnector.js'

vi.mock('mqtt', () => ({ connect: vi.fn() }))

class FakeClient extends EventEmitter {
  connected = false
  disconnecting = false
  disconnected = false
  options = { protocol: 'mqtt', host: 'localhost', port: 1883 }
  reconnect = vi.fn()
}

let client: FakeClient
beforeEach(() => {
  client = new FakeClient()
  vi.mocked(connect)
    .mockReset()
    .mockReturnValue(client as any)
  Config['config'] = { mqttbasetopic: 'm2m', mqttconnect: { mqttserverurl: 'mqtt://localhost:1883' } } as any
})

test('requests made while connecting share one connection and run once it is established', () => {
  const conn = new MqttConnector()
  const onConnect = vi.fn()
  const callbacks = [vi.fn(), vi.fn(), vi.fn()]
  conn.addOnConnectListener(onConnect)
  callbacks.forEach((cb) => conn.getMqttClient(cb))

  expect(connect).toHaveBeenCalledTimes(1)
  expect(client.reconnect).not.toHaveBeenCalled()
  expect(onConnect).not.toHaveBeenCalled()

  client.connected = true
  client.emit('connect')
  expect(onConnect).toHaveBeenCalledTimes(1)
  callbacks.forEach((cb) => expect(cb).toHaveBeenCalledTimes(1))
})

test('connect listeners do not run on a reconnect attempt, only when it succeeds', () => {
  const conn = new MqttConnector()
  const onConnect = vi.fn()
  conn.addOnConnectListener(onConnect)
  conn.getMqttClient(() => {})
  client.emit('reconnect')
  expect(onConnect).not.toHaveBeenCalled()
  client.emit('connect')
  expect(onConnect).toHaveBeenCalledTimes(1)
})

test('an ended client is reconnected', () => {
  const conn = new MqttConnector()
  conn.getMqttClient(() => {})
  client.disconnected = true
  conn.getMqttClient(() => {})
  expect(client.reconnect).toHaveBeenCalledTimes(1)
})
