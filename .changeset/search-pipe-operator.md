---
'druid-query-toolkit': minor
---

Parse the `|> SEARCH [target,] 'query'` pipe operator as `SqlSearchPipeOperator`, and unpipe it to `WHERE LOG_SEARCH(target, 'query')`
