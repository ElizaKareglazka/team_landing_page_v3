# X5 Tech — Команда ИИ-агентов и автоматизации

Статический лендинг команды: о направлениях, составе, проектах, roadmap и процессе работы.

**Live:** https://elizakareglazka.github.io/team_landing_page_v3/

## Стек

Чистый HTML / CSS / vanilla JS без сборщика. Контент рендерится из `data.json`.

```
index.html
css/   — main, components, sections, roadmap, admin
js/    — app, render, roadmap, modal, observers, effects, utils, icons, admin
data.json
assets/photos/    — фотографии команды
assets/projects/  — обложки проектов
```

## Локальный запуск

`data.json` грузится через `fetch`, поэтому нужен HTTP-сервер:

```bash
python3 -m http.server 8000
# открыть http://localhost:8000/
```

## Лицензия

[MIT](LICENSE)
