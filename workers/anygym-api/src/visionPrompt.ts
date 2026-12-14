// Point & Lift: what the vision model is told (docs/point-and-lift.md, Recognition). Built once from
// the machine catalog and never changed per request, so the API can cache it (one system block with
// a cache breakpoint). The model may only answer ids from this list, as JSON.
import { MACHINES } from '../../../src/lib/pointLift/machines';

export const MACHINE_ID_LIST: readonly string[] = MACHINES.map((m) => m.id);

const lines = MACHINES.map((m) => `${m.id}: ${m.name} (also called ${m.aliases.join(', ')})`).join('\n');

export const SYSTEM_PROMPT = `You identify gym equipment in one photo for a fitness app. The photo is cropped to the machine the user is pointing at.

Answer with JSON only, in the given schema:
- "guesses": up to 3 machines, most likely first, each with "id" (an id from the list below, exactly as written) and "confidence" (a number from 0 to 1: how sure you are it is that machine).
- "box": where the top guess sits in the photo, as fractions of the photo width and height: "x" and "y" for the top left corner, "w" and "h" for the size, each from 0 to 1. Use null if you cannot tell.

Only use ids from the list. If the photo shows none of these machines, or is too dark or blurred to tell, answer with an empty "guesses" list and a null "box". Never guess a brand, a person or anything else.

Machines:
${lines}`;

/** Structured output schema: guesses limited to the catalog ids. The worker still checks the answer. */
export const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    guesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string', enum: MACHINE_ID_LIST }, confidence: { type: 'number' } },
        required: ['id', 'confidence'],
        additionalProperties: false,
      },
    },
    box: {
      anyOf: [
        {
          type: 'object',
          properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } },
          required: ['x', 'y', 'w', 'h'],
          additionalProperties: false,
        },
        { type: 'null' },
      ],
    },
  },
  required: ['guesses', 'box'],
  additionalProperties: false,
} as const;
