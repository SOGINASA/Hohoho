import { plural } from './plural';

const forms: [string, string, string] = ['участник', 'участника', 'участников'];

describe('plural', () => {
  it.each([
    [1, '1 участник'],
    [2, '2 участника'],
    [5, '5 участников'],
    [11, '11 участников'],
    [21, '21 участник'],
    [22, '22 участника'],
  ])('%i', (count, expected) => {
    expect(plural(count, forms)).toBe(expected);
  });
});
