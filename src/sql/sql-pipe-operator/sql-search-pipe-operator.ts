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

import type { SqlTypeDesignator, Substitutor } from '../sql-base';
import { SqlBase } from '../sql-base';
import type { SqlColumn } from '../sql-column/sql-column';
import { SqlLiteral } from '../sql-literal/sql-literal';
import type { SqlPlaceholder } from '../sql-placeholder/sql-placeholder';
import type { SqlStar } from '../sql-star/sql-star';

import type { SqlPipeOperatorValue } from './sql-pipe-operator';
import { SqlPipeOperator } from './sql-pipe-operator';

export type SqlSearchTarget = SqlStar | SqlColumn;
export type SqlSearchQuery = SqlLiteral | SqlPlaceholder;

export interface SqlSearchPipeOperatorValue extends SqlPipeOperatorValue {
  target?: SqlSearchTarget;
  query: SqlSearchQuery;
}

/**
 * The \`|> SEARCH [target,] 'query'\` pipe operator, which is shorthand for
 * \`|> WHERE LOG_SEARCH(target, 'query')\`. The target defaults to `*`.
 */
export class SqlSearchPipeOperator extends SqlPipeOperator {
  static type: SqlTypeDesignator = 'searchPipeOperator';

  static DEFAULT_SEARCH_KEYWORD = 'SEARCH';

  static create(query: SqlSearchQuery | string, target?: SqlSearchTarget): SqlSearchPipeOperator {
    return new SqlSearchPipeOperator({
      target,
      query: typeof query === 'string' ? SqlLiteral.create(query) : query,
    });
  }

  public readonly target?: SqlSearchTarget;
  public readonly query: SqlSearchQuery;

  constructor(options: SqlSearchPipeOperatorValue) {
    super(options, SqlSearchPipeOperator.type);
    this.target = options.target;
    this.query = options.query;
  }

  public valueOf(): SqlSearchPipeOperatorValue {
    const value = super.valueOf() as SqlSearchPipeOperatorValue;
    value.target = this.target;
    value.query = this.query;
    return value;
  }

  protected _toRawOperatorString(): string {
    const rawParts: string[] = [
      this.getKeyword('search', SqlSearchPipeOperator.DEFAULT_SEARCH_KEYWORD),
      this.getSpace('postSearch'),
    ];

    if (this.target) {
      rawParts.push(
        this.target.toString(),
        this.getSpace('preComma', ''),
        ',',
        this.getSpace('postComma'),
      );
    }

    rawParts.push(this.query.toString());
    return rawParts.join('');
  }

  public changeTarget(target: SqlSearchTarget | undefined): this {
    const value = this.valueOf();
    if (target) {
      value.target = target;
    } else {
      delete value.target;
      value.spacing = this.getSpacingWithout('preComma', 'postComma');
    }
    return SqlBase.fromValue(value);
  }

  public changeQuery(query: SqlSearchQuery | string): this {
    const value = this.valueOf();
    value.query = typeof query === 'string' ? SqlLiteral.create(query) : query;
    return SqlBase.fromValue(value);
  }

  public _walkInner(
    nextStack: SqlBase[],
    fn: Substitutor,
    postorder: boolean,
  ): SqlPipeOperator | undefined {
    let ret = this;

    if (this.target) {
      const target = this.target._walkHelper(nextStack, fn, postorder);
      if (!target) return;
      if (target !== this.target) {
        ret = ret.changeTarget(target as SqlSearchTarget);
      }
    }

    const query = this.query._walkHelper(nextStack, fn, postorder);
    if (!query) return;
    if (query !== this.query) {
      ret = ret.changeQuery(query as SqlSearchQuery);
    }

    return ret;
  }
}

SqlBase.register(SqlSearchPipeOperator);
