import crypto from 'crypto';

/**
 * Five distinct B2B mock scenarios so repeated simulator runs produce varied,
 * realistic AgentPhone webhook payloads instead of identical data.
 */
export const SIMULATOR_SCENARIOS = [
  {
    id: 'saas-demo',
    defaultNumber: '+14155550199',
    objective: 'Confirm tomorrow 4 PM product walkthrough',
    durationSeconds: 48,
    callSuccessful: true,
    status: 'completed',
    summary: 'Prospect confirmed tomorrow at 4:00 PM PT for the SaaS walkthrough and requested an invite.',
    smsBody: 'Yes, 4 PM tomorrow works great for the walkthrough! Send the calendar invite.',
    transcript: [
      { role: 'agent', content: 'Hi! Calling from Acme to confirm tomorrow at 4 PM for your product walkthrough.' },
      { role: 'user', content: 'Yes, 4 PM works for me. Please send a calendar invite.' },
      { role: 'agent', content: 'Locked in for 4 PM tomorrow. Sending confirmation now!' },
    ],
  },
  {
    id: 'dental-reschedule',
    defaultNumber: '+13125550142',
    objective: 'Confirm Friday 10:30 AM dental cleaning slot',
    durationSeconds: 64,
    callSuccessful: true,
    status: 'completed',
    summary: 'Patient moved Friday 10:30 AM cleaning to Monday at 9:00 AM due to travel.',
    smsBody: 'Could we move Friday 10:30 AM to Monday 9:00 AM instead? Traveling this weekend.',
    transcript: [
      { role: 'agent', content: 'Hello! Calling from BrightSmile Dental to confirm your Friday 10:30 AM cleaning.' },
      { role: 'user', content: 'Actually I am traveling Friday—do you have Monday at 9 AM?' },
      { role: 'agent', content: 'Monday 9:00 AM is open. I have updated your booking to Monday morning.' },
    ],
  },
  {
    id: 'order-status',
    defaultNumber: '+12125550188',
    objective: 'Notify customer about Order #4421 Thursday delivery',
    durationSeconds: 41,
    callSuccessful: true,
    status: 'completed',
    summary: 'Caller verified Order #4421 delivery address and confirmed someone will sign Thursday.',
    smsBody: 'Got it on Order #4421—someone will be at reception Thursday to sign.',
    transcript: [
      { role: 'agent', content: 'Hi! Quick update on Order #4421—it shipped today and arrives Thursday afternoon.' },
      { role: 'user', content: 'Awesome, will someone need to sign for it?' },
      { role: 'agent', content: 'Yes, a signature is required. Reception at your office can sign as well.' },
    ],
  },
  {
    id: 'logistics-dock',
    defaultNumber: '+16505550133',
    objective: 'Confirm carrier arrival window for Dock 3',
    durationSeconds: 57,
    callSuccessful: true,
    status: 'completed',
    summary: 'Dispatch confirmed Freight #882 driver is arriving between 9:00 AM and 11:00 AM at Dock 3.',
    smsBody: 'Driver for Freight #882 is on schedule for Dock 3 between 9 and 11 AM.',
    transcript: [
      { role: 'agent', content: 'Calling warehouse dispatch to confirm tomorrow’s delivery window for Freight #882.' },
      { role: 'user', content: 'Confirmed—Dock 3 is reserved between 9 AM and 11 AM.' },
      { role: 'agent', content: 'Thanks, logging Dock 3 9–11 AM in our dispatch system.' },
    ],
  },
  {
    id: 'voicemail-followup',
    defaultNumber: '+12065550175',
    objective: 'Follow up on inbound enterprise pricing inquiry',
    durationSeconds: 19,
    callSuccessful: false,
    status: 'completed',
    summary: 'Reached carrier voicemail. Left callback number and queued follow-up task.',
    smsBody: 'Sorry I missed your call—can you text me your enterprise pricing link?',
    transcript: [
      { role: 'user', content: 'Hi, you have reached Jordan. Please leave a message after the tone.' },
      { role: 'agent', content: 'Hi Jordan, following up on your pricing request. Feel free to reply by text anytime.' },
    ],
  },
];

let scenarioCursor = 0;

/**
 * Picks the next scenario in rotation and builds an AgentPhone-shaped webhook payload.
 */
export function buildSimulatedPayload({ mode = 'call', toNumber, objective, agentId, numberId } = {}) {
  const scenario = SIMULATOR_SCENARIOS[scenarioCursor];
  scenarioCursor = (scenarioCursor + 1) % SIMULATOR_SCENARIOS.length;

  const idSuffix = crypto.randomBytes(4).toString('hex');
  const cleanNumber = toNumber && toNumber !== '+14155550199' ? toNumber : scenario.defaultNumber;
  const cleanObjective =
    objective && objective !== 'Confirm tomorrow 4 PM product walkthrough'
      ? objective
      : scenario.objective;

  if (mode === 'sms') {
    return {
      scenarioId: scenario.id,
      payload: {
        event: 'agent.message',
        channel: 'sms',
        timestamp: new Date().toISOString(),
        agentId: agentId || 'agt_demo_starter',
        data: {
          conversationId: `conv_sim_${idSuffix}`,
          from: cleanNumber,
          to: '+19493925136',
          message: scenario.smsBody,
          direction: 'inbound',
          receivedAt: new Date().toISOString(),
        },
      },
    };
  }

  return {
    scenarioId: scenario.id,
    payload: {
      event: 'agent.call_ended',
      channel: 'voice',
      timestamp: new Date().toISOString(),
      agentId: agentId || 'agt_demo_starter',
      objective: cleanObjective,
      data: {
        callId: `call_sim_${idSuffix}`,
        numberId: numberId || 'num_demo_starter',
        direction: 'outbound',
        from: '+19493925136',
        to: cleanNumber,
        startedAt: new Date(Date.now() - scenario.durationSeconds * 1000).toISOString(),
        endedAt: new Date().toISOString(),
        durationSeconds: scenario.durationSeconds,
        status: scenario.status,
        callSuccessful: scenario.callSuccessful,
        summary: scenario.summary,
        transcript: scenario.transcript,
      },
    },
  };
}
