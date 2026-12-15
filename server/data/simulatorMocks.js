import crypto from 'crypto';

/**
 * Five distinct B2B scenarios for call_ended and inbound message simulations.
 */
export const SIMULATOR_SCENARIOS = [
  {
    id: 'saas-demo',
    defaultNumber: '+14155550199',
    objective: 'Confirm tomorrow 4 PM product walkthrough',
    outboundSms: 'Hi! Just confirming our product walkthrough tomorrow at 4:00 PM PT. Does that still work for you?',
    agentSmsReply: 'Just sent the calendar invite for tomorrow at 4:00 PM PT. Talk soon!',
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
    outboundSms: 'Hello from BrightSmile Dental! Confirming your cleaning this Friday at 10:30 AM. Let us know if you need to reschedule.',
    agentSmsReply: 'Monday at 9:00 AM is confirmed! Updated your BrightSmile Dental cleaning—safe travels!',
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
    outboundSms: 'Hi! Quick update on Order #4421—it shipped today and arrives Thursday afternoon. Will someone be there to sign?',
    agentSmsReply: 'Perfect, noted that reception will sign on Thursday. Have a great day!',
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
    outboundSms: 'Hi dispatch, checking on Freight #882—is Dock 3 still confirmed for arrival tomorrow morning?',
    agentSmsReply: 'Great, we have logged Dock 3 for 9:00–11:00 AM tomorrow. Thanks!',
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
    outboundSms: 'Hi Jordan, just following up on your enterprise pricing inquiry—happy to share the link here if you prefer text.',
    agentSmsReply: 'Sent our enterprise pricing link: agentphone.ai/pricing — happy to hop on a quick call anytime!',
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

function nextScenario() {
  const scenario = SIMULATOR_SCENARIOS[scenarioCursor];
  scenarioCursor = (scenarioCursor + 1) % SIMULATOR_SCENARIOS.length;
  return scenario;
}

/**
 * Builds an AgentPhone-accurate mock webhook payload for any of the 9 event types.
 */
export function buildSimulatedPayload({
  eventType,
  mode = 'call',
  toNumber,
  objective,
  agentId,
  numberId,
  scenario: providedScenario,
  idSuffix: providedIdSuffix,
  channelOverride,
} = {}) {
  const scenario = providedScenario || nextScenario();
  const resolvedEvent = eventType || (mode === 'sms' ? 'agent.message' : 'agent.call_ended');
  const idSuffix = providedIdSuffix || crypto.randomBytes(4).toString('hex');
  const cleanNumber = toNumber && toNumber !== '+14155550199' ? toNumber : scenario.defaultNumber;
  const cleanObjective =
    objective && objective !== 'Confirm tomorrow 4 PM product walkthrough'
      ? objective
      : scenario.objective;
  const agt = agentId || 'agt_demo_starter';
  const num = numberId || 'num_demo_starter';
  const now = new Date().toISOString();

  switch (resolvedEvent) {
    case 'agent.call_started':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.call_started',
          channel: 'voice',
          timestamp: now,
          agentId: agt,
          objective: cleanObjective,
          data: {
            callId: `call_sim_${idSuffix}`,
            numberId: num,
            agentId: agt,
            direction: 'outbound',
            from: '+19493925136',
            to: cleanNumber,
            startedAt: now,
          },
        },
      };

    case 'agent.message':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.message',
          channel: 'sms',
          timestamp: now,
          agentId: agt,
          data: {
            messageId: `msg_sim_${idSuffix}`,
            conversationId: `conv_sim_${idSuffix}`,
            numberId: num,
            from: cleanNumber,
            to: '+19493925136',
            message: scenario.smsBody,
            direction: 'inbound',
            receivedAt: now,
          },
        },
      };

    case 'agent.message_delivered':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.message_delivered',
          channel: 'sms',
          timestamp: now,
          agentId: agt,
          data: {
            messageId: `msg_sim_${idSuffix}`,
            conversationId: `conv_sim_${idSuffix}`,
            numberId: num,
            from: '+19493925136',
            to: cleanNumber,
            status: 'delivered',
            deliveredAt: now,
          },
        },
      };

    case 'agent.message_read':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.message_read',
          channel: channelOverride || 'whatsapp',
          timestamp: now,
          agentId: agt,
          data: {
            messageId: `msg_sim_${idSuffix}`,
            conversationId: `conv_sim_${idSuffix}`,
            numberId: num,
            from: '+19493925136',
            to: cleanNumber,
            status: 'read',
            readAt: now,
          },
        },
      };

    case 'agent.message_failed':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.message_failed',
          channel: 'sms',
          timestamp: now,
          agentId: agt,
          data: {
            messageId: `msg_sim_${idSuffix}`,
            conversationId: `conv_sim_${idSuffix}`,
            numberId: num,
            from: '+19493925136',
            to: cleanNumber,
            status: 'failed',
            code: 'CARRIER_UNREGISTERED',
            failureReason: 'Simulated carrier rejection: 10DLC campaign required for US A2P SMS.',
          },
        },
      };

    case 'agent.reaction':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.reaction',
          channel: 'imessage',
          timestamp: now,
          agentId: agt,
          data: {
            conversationId: `conv_sim_${idSuffix}`,
            numberId: num,
            reactionType: 'love',
            fromNumber: cleanNumber,
            direction: 'inbound',
            messageId: `msg_sim_${idSuffix}`,
            messageBody: cleanObjective,
            createdAt: now,
          },
        },
      };

    case 'agent.contact_shared':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.contact_shared',
          channel: 'imessage',
          timestamp: now,
          agentId: agt,
          data: {
            numberId: num,
            address: cleanNumber,
            displayName: 'Alex Rivera',
            firstName: 'Alex',
            lastName: 'Rivera',
          },
        },
      };

    case 'number.released':
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'number.released',
          timestamp: now,
          agentId: agt,
          data: {
            numberId: num,
            phoneNumber: cleanNumber,
            reason: 'expired',
            expiresAt: now,
          },
        },
      };

    case 'agent.call_ended':
    default:
      return {
        scenarioId: scenario.id,
        payload: {
          event: 'agent.call_ended',
          channel: 'voice',
          timestamp: now,
          agentId: agt,
          objective: cleanObjective,
          data: {
            callId: `call_sim_${idSuffix}`,
            numberId: num,
            direction: 'outbound',
            from: '+19493925136',
            to: cleanNumber,
            startedAt: new Date(Date.now() - scenario.durationSeconds * 1000).toISOString(),
            endedAt: now,
            durationSeconds: scenario.durationSeconds,
            status: scenario.status,
            callSuccessful: scenario.callSuccessful,
            summary: scenario.summary,
            transcript: scenario.transcript,
          },
        },
      };
  }
}

/**
 * Builds a realistic timed webhook sequence for Voice Call or Text / SMS.
 * Replicates AgentPhone firing start/delivered immediately and follow-up updates a few seconds later.
 */
export function buildTimedSimulationSequence({
  mode = 'call',
  toNumber,
  objective,
  agentId,
  numberId,
} = {}) {
  const scenario = nextScenario();
  const idSuffix = crypto.randomBytes(4).toString('hex');
  const cleanNumber = toNumber && toNumber !== '+14155550199' ? toNumber : scenario.defaultNumber;
  const cleanObjective =
    objective && objective !== 'Confirm tomorrow 4 PM product walkthrough'
      ? objective
      : scenario.objective;
  const baseArgs = { mode, toNumber, objective, agentId, numberId, scenario, idSuffix };

  if (mode === 'sms') {
    const isDefaultObjective =
      !objective ||
      objective === 'Confirm tomorrow 4 PM product walkthrough' ||
      objective === 'Hi! Just confirming our product walkthrough tomorrow at 4:00 PM.';
    const outboundMessage = isDefaultObjective ? scenario.outboundSms : objective;

    const delivered = buildSimulatedPayload({ ...baseArgs, eventType: 'agent.message_delivered' });
    const read = buildSimulatedPayload({
      ...baseArgs,
      eventType: 'agent.message_read',
      channelOverride: 'sms',
    });
    const reply = buildSimulatedPayload({ ...baseArgs, eventType: 'agent.message' });
    reply.payload.data.messageId = `msg_sim_${idSuffix}_reply`;
    reply.payload.recentHistory = [
      {
        content: outboundMessage,
        direction: 'outbound',
        channel: 'sms',
        at: delivered.payload.timestamp,
      },
    ];

    const agentClose = buildSimulatedPayload({ ...baseArgs, eventType: 'agent.message' });
    agentClose.payload.data = {
      ...agentClose.payload.data,
      messageId: `msg_sim_${idSuffix}_close`,
      from: '+19493925136',
      to: cleanNumber,
      message: scenario.agentSmsReply,
      direction: 'outbound',
    };
    agentClose.payload.recentHistory = [
      ...reply.payload.recentHistory,
      {
        content: scenario.smsBody,
        direction: 'inbound',
        channel: 'sms',
        at: reply.payload.timestamp,
      },
    ];

    const closeDelivered = buildSimulatedPayload({
      ...baseArgs,
      eventType: 'agent.message_delivered',
    });
    closeDelivered.payload.data.messageId = `msg_sim_${idSuffix}_close`;

    return {
      scenarioId: scenario.id,
      initialRow: {
        call_id: `conv_sim_${idSuffix}`,
        channel: 'sms',
        direction: 'outbound',
        to_number: cleanNumber,
        objective: outboundMessage,
        event_type: 'dispatch.sms',
        status: 'sent',
        hmac_verified: false,
        summary: `Outbound SMS sent: ${outboundMessage.slice(0, 120)}`,
        transcript: [{ role: 'agent', content: outboundMessage }],
        raw_payload: {
          simulated: true,
          id: `msg_sim_${idSuffix}`,
          conversationId: `conv_sim_${idSuffix}`,
          to: cleanNumber,
          status: 'sent',
          _timeline: [{ event: 'dispatch.sms', status: 'sent', at: new Date().toISOString() }],
        },
      },
      steps: [
        { delayMs: 2000, label: 'Text delivered', payload: delivered.payload },
        { delayMs: 4000, label: 'Text read by recipient', payload: read.payload },
        { delayMs: 6000, label: 'Customer reply received', payload: reply.payload },
        { delayMs: 8000, label: 'Agent confirmation sent', payload: agentClose.payload },
        { delayMs: 9500, label: 'Confirmation delivered', payload: closeDelivered.payload },
      ],
    };
  }

  const started = buildSimulatedPayload({ ...baseArgs, eventType: 'agent.call_started' });
  const ended = buildSimulatedPayload({ ...baseArgs, eventType: 'agent.call_ended' });

  return {
    scenarioId: scenario.id,
    initialRow: {
      call_id: `call_sim_${idSuffix}`,
      channel: 'voice',
      direction: 'outbound',
      to_number: cleanNumber,
      objective: cleanObjective,
      event_type: 'dispatch.call',
      status: 'queued',
      hmac_verified: false,
      summary: 'Dialing recipient — waiting for call pickup...',
      raw_payload: {
        simulated: true,
        callId: `call_sim_${idSuffix}`,
        toNumber: cleanNumber,
        status: 'queued',
        _timeline: [{ event: 'dispatch.call', status: 'queued', at: new Date().toISOString() }],
      },
    },
    steps: [
      { delayMs: 2500, label: 'Call connected (in_progress)', payload: started.payload },
      { delayMs: 6000, label: 'Call ended & transcript logged', payload: ended.payload },
    ],
  };
}
