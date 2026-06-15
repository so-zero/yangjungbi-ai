# CONTEXT.md

# Project Overview

양중비 자동 견적 시스템

- Google Apps Script 기반
- 카카오톡 견적 데이터 학습
- 자재량 → 점수 → 예상 양중비 산출

---

# Current Production Model

## V3.1

Score Weight

- 석고 = 1
- 각재 = 4
- 합판 = 3
- 단열재 = 1

Price Table

if score <= 56:
 110000

if score <= 90:
 120000

...

---

# Validation Results

## Baseline

116건

±1만원 정확도
93.97%

MAE
6207원

---

## Test

96건

±1만원 정확도
86.46%

MAE
10833원

---

## Combined

212건

±1만원 정확도
90.57%

MAE
8302원

---

# Accepted Decisions

## V3.1 유지

사유

- 일반화 성능 가장 안정적
- 과적합 위험 적음

---

# Rejected Ideas

## 계단 할증

조건

stairs && floor >= 3 && score >= 50

결과

정확도 개선 없음

채택 안함

---

## 1층 할인

결과

효과 미미

채택 안함

---

## 문틀/문짝 가중치

결과

정확도 변화 없음

채택 안함

---

# Candidate Changes

## 100,000원 구간

제안

score <= 40

100000원

결과

정확도 동일

MAE

8302 → 7500

상태

검토중

---


# Changelog

## 2026-06-15

- Block Segmentation Bug 수정
- 가격 추출 개선
- 층수 추출 개선
- transport_type 통합
- V3.1 모델 확정
- GitHub 저장소 생성

결정

V3.1 유지

사유

- 신규 데이터에서도 86.46% 유지
- V3.2는 학습 데이터에서는 개선
- 검증 데이터에서는 일반화 이점 확인 불가
- 현재는 데이터 확보 우선

상태

Production