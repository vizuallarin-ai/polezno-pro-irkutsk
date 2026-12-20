<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Рабочее пространство ИркПортала

- Основной рабочий каталог: `D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk-engineering-closeout`.
- Общая Git-база: `D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk\.git`.
- Корень проекта: `D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk`. Новые дополнительные worktree размещай в его `Worktrees`. Существующие согласованные общие каталоги артефактов и архивов на D: сохраняются до переноса с проверкой зависимостей.
- Согласованные продуктовые требования и последовательность пакетов: `docs/IRKPORTAL_MASTER_ROADMAP.md`.
- Установленный WSL Node: `/opt/node-22.23.5/bin/node`.
- Используй существующий оптимизированный release pipeline; не создавай параллельные копии проекта без обоснованной необходимости.

## Independent Visual QA для публичных UI-изменений

Для задач, где критерий включает визуальное качество, основной исполнитель реализует изменения, а один отдельный subagent действует как независимый Senior Art Director / Visual QA: он самостоятельно изучает согласованные требования, дизайн-систему и реальные браузерные скриншоты, затем сообщает конкретные дефекты и вердикт. Не считать тесты, DOM-метрики или отчёт реализации визуальной приёмкой. При существенном дефекте вернуть работу на исправление и повторно предъявить новые скриншоты; не более трёх циклов «реализация → критика → исправление». Проверять только изменённые или ранее не доказанные состояния на реальных целевых viewport и в натуральном масштабе. Критик не меняет продуктовый код. Если subagent недоступен, сообщить об этом явно и выполнить отдельный самокритичный проход, не называя его независимым. Сохранить исходные инструкции, пользовательские файлы и ограничения релиза.

## Временные данные

Для проектных операций Windows задавай TEMP и TMP процесса в D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk\Temp. Для WSL используй тот же каталог через /mnt/d либо согласованный ext4-каталог на D:. Общие Node, PostgreSQL, npm и Playwright остаются внутри Ubuntu-24.04 на D:.

## Согласованность публичного интерфейса

- В публичном тексте, включая отображаемый контент CMS, используй обычный дефис вместо длинного тире. Сохраняй технические данные и синтаксис без изменений.
- Используй существующие токены скругления для публичных компонентов и шаблонов. Устраняй необоснованные острые углы, сохраняя утверждённую асимметрию. По возможности исправляй первопричину в общих компонентах и стилях. Глобальные CSS-хаки исключены.
