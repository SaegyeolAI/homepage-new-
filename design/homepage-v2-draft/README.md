# 새결 홈페이지 v2 초안

코드에 반영하기 전 시안입니다. 실제 사이트(`saegyeol-homepage/`)는 바뀌지 않습니다.

- `html/`: 브라우저로 바로 여는 페이지 (홈, 여울, 자주 묻는 질문, 문의 상태 명세, 각 모바일판)
- `boards/`: Claude 디자인 캔버스용 아트보드 원본
- `tools/gen_boards.py`: 아트보드 생성기. `measure.py`로 높이를 잰 뒤 다시 생성하고, `to_html.py`로 `html/`을 만듭니다.
- `docs/`: 문구 원고와 변경 표 (원고는 12-03 오후 수정분이 아직 반영되지 않았습니다)

대표 승인 뒤 `saegyeol-homepage/src/pages/`에 구현합니다.
