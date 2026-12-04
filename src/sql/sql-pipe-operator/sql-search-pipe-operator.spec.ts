/*
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { SqlPipesQuery } from '../..';
import {
  SqlColumn,
  SqlExpression,
  SqlLiteral,
  SqlPlaceholder,
  SqlSearchPipeOperator,
  SqlStar,
  SqlTable,
} from '../..';
import { backAndForthPipeOperator } from '../../test-utils';

function parseOperator(sql: string): SqlSearchPipeOperator {
  return (SqlExpression.parse(`FROM t ${sql}`) as SqlPipesQuery).getLastPipeOperator() as any;
}

describe('SqlSearchPipeOperator', () => {
  describe('parses', () => {
    it.each([
      `|> SEARCH 'xyz'`,
      `|> search  'it''s'`,
      `|> SEARCH ?`,
      `|> SEARCH U&'\\00e9'`,
      `|> SEARCH *, 'xyz'`,
      `|> SEARCH m.*, 'xyz'`,
      `|> SEARCH m . * ,'xyz'`,
      `|> SEARCH _log, 'xyz'`,
      `|> SEARCH m._log, ?`,
      `|> SEARCH "m"."_log" , 'xyz'`,
    ])('does back and forth with %s', sql => {
      backAndForthPipeOperator(sql, SqlSearchPipeOperator);
    });

    it('parses the parts', () => {
      const operator = parseOperator(`|> SEARCH m.*, 'xyz'`);

      expect(operator.target).toBeInstanceOf(SqlStar);
      expect(String(operator.target)).toEqual('m.*');
      expect((operator.query as SqlLiteral).value).toEqual('xyz');
    });

    it('parses without a target', () => {
      expect(parseOperator(`|> SEARCH 'xyz'`).target).toBeUndefined();
    });

    it('chains with other operators', () => {
      const sql = `FROM t |> SEARCH 'a' |> SEARCH 'b' |> AGGREGATE COUNT(*) AS c`;

      expect(SqlExpression.parse(sql).toString()).toEqual(sql);
    });
  });

  describe('does not parse', () => {
    it.each([
      `FROM t |> SEARCH`,
      `FROM t |> SEARCH _raw`,
      `FROM t |> SEARCH 1`,
      `FROM t |> SEARCH CONCAT('x', 'yz')`,
      `FROM t |> SEARCH m.*, _raw`,
      `FROM t |> SEARCH 'a', 'b'`,
      `FROM t |> SEARCH a + 1, 'xyz'`,
    ])('rejects %s', sql => {
      expect(() => SqlExpression.parse(sql)).toThrow('Expected');
    });
  });

  describe('.create', () => {
    it('makes a string literal from a string', () => {
      expect(SqlSearchPipeOperator.create('xyz').toString()).toEqual(`|> SEARCH 'xyz'`);
    });

    it('takes a placeholder and a target', () => {
      expect(
        SqlSearchPipeOperator.create(
          SqlPlaceholder.PLACEHOLDER,
          SqlStar.create(SqlTable.create('m')),
        ).toString(),
      ).toEqual(`|> SEARCH "m".*, ?`);
    });
  });

  describe('#changeTarget', () => {
    it('adds a target', () => {
      expect(
        parseOperator(`|> SEARCH 'xyz'`).changeTarget(SqlColumn.create('_log')).toString(),
      ).toEqual(`|> SEARCH "_log", 'xyz'`);
    });

    it('removes the target and its comma', () => {
      expect(parseOperator(`|> SEARCH m.* , 'xyz'`).changeTarget(undefined).toString()).toEqual(
        `|> SEARCH 'xyz'`,
      );
    });
  });

  describe('#changeQuery', () => {
    it('replaces the query', () => {
      expect(parseOperator(`|> SEARCH *, 'a'`).changeQuery('b').toString()).toEqual(
        `|> SEARCH *, 'b'`,
      );
    });
  });

  describe('#walk', () => {
    it('walks the target and the query', () => {
      expect(
        parseOperator(`|> SEARCH a, 'x'`)
          .walk(ex => {
            if (ex instanceof SqlColumn) return SqlColumn.create('b');
            if (ex instanceof SqlLiteral) return SqlLiteral.create('y');
            return ex;
          })
          .toString(),
      ).toEqual(`|> SEARCH "b", 'y'`);
    });

    it('stops when the substitutor returns undefined', () => {
      const operator = parseOperator(`|> SEARCH a, 'x'`);

      expect(operator.walk(ex => (ex instanceof SqlColumn ? undefined : ex))).toBe(operator);
    });

    it('returns the same operator when nothing changes', () => {
      const operator = parseOperator(`|> SEARCH a, 'x'`);

      expect(operator.walk(ex => ex)).toBe(operator);
    });
  });
});
