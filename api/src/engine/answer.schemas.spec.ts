import { buildJsonSchema } from './answer.schemas.js';

describe('buildJsonSchema', () => {
  it('AI-041, AI-042: the investigation allows the ids of the turn, or null', () => {
    expect(buildJsonSchema('INVESTIGATION', ['a', 'b'], true)).toMatchObject({
      type: 'object',
      properties: {
        action: {
          anyOf: [{ type: 'string', enum: ['a', 'b'] }, { type: 'null' }],
        },
        new_condition: { type: ['string', 'null'] },
        removed_condition: { type: ['string', 'null'] },
        narration: { type: 'string' },
      },
      required: ['action', 'new_condition', 'removed_condition', 'narration'],
      additionalProperties: false,
    });
  });

  it('ENG-026: with no available action, only null is allowed', () => {
    expect(buildJsonSchema('INVESTIGATION', [], true)).toMatchObject({
      properties: { action: { type: 'null' } },
    });
  });

  it('AI-041, AI-043: the resolution allows the reachable endings, or null', () => {
    expect(buildJsonSchema('RESOLUTION', ['convicted'], true)).toMatchObject({
      type: 'object',
      properties: {
        ending: {
          anyOf: [{ type: 'string', enum: ['convicted'] }, { type: 'null' }],
        },
        narration: { type: 'string' },
      },
      required: ['ending', 'narration'],
      additionalProperties: false,
    });
  });

  it('AI-043: on a final turn, null is not allowed', () => {
    const schema = buildJsonSchema('RESOLUTION', ['convicted', 'doubt'], false);

    expect(schema.properties?.['ending']).toEqual({
      type: 'string',
      enum: ['convicted', 'doubt'],
    });
  });

  it('refuses a turn where the model could answer nothing', () => {
    expect(() => buildJsonSchema('RESOLUTION', [], false)).toThrow(/No id/);
  });
});
