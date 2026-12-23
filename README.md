# 개인 유아식 아카이브

레시피 사진을 선택하고 AI로 레시피 읽기를 누르면 사진 전체를 로컬 Python 서버를 통해 OpenAI Responses API에 보낸다. 제목, 재료, 만드는 순서, 전사문, 확인 사항을 검토한 후 저장한다. 분석 없이 직접 입력할 수도 있다.

## 로컬 실행

Python 3.10 이상에서 환경 변수 OPENAI_API_KEY를 서버 프로세스에 설정한다. API 호출은 과금될 수 있다. 기본 모델은 gpt-4.1-mini이며 OPENAI_MODEL로 이미지 입력과 구조화 출력을 지원하는 다른 모델을 지정할 수 있다. 키를 앱 코드나 저장소에 작성하지 않는다.

```sh
python3 server.py --host 127.0.0.1 --port 8800
```

http://127.0.0.1:8800/ 에서 연다. 서버는 로컬 사용 전용이다. 서버 인증이 없으므로 외부에 노출하지 않는다. PNG, JPEG, WebP 사진 한 장을 최대 8MB까지 처리한다. AI 결과의 수량과 단위는 원본과 대조한다.

## 클라우드 운영

HTTPS에서는 cloud.js에 지정한 Supabase 프로젝트로 Google 로그인하며 이메일 로그인도 보조 수단으로 제공한다. 관리자는 Auth에서 이메일 확인을 필수로 유지하고 URL Configuration의 Site URL과 Redirect URLs에 정확한 Pages 주소를 등록한다. 소유자가 처음 이메일 인증을 마치면 DB 트리거가 비공개 보관함을 만든다. 기존 소유자와 같은 확인된 이메일로 Google 로그인하여 기존 계정을 사용한다. 신규 가입은 제한한다.

Google 로그인 활성화:

1. Google Auth Platform에서 웹 애플리케이션 OAuth 클라이언트를 만든다.
2. 승인된 JavaScript 원본에 `https://ucrystal.github.io`, 승인된 리디렉션 URI에 `https://jnrgtevfvxgiptaxpgjs.supabase.co/auth/v1/callback`을 추가한다.
3. Supabase Auth의 Google 공급자 설정에 Client ID와 Client Secret을 등록한다. Secret은 공개 저장소나 프런트엔드에 넣지 않는다.
4. 기존 보관함 소유자와 동일한 Google 이메일로 로그인하고 기존 기록과 원본 사진에 접근되는지 확인한다. 검증 전에는 이메일 로그인 공급자를 비활성화하지 않는다.

DB 초기화는 supabase/migrations 파일을 순서대로 적용하고 관리자만 archive_private.allowed_email에 소유자 주소 한 개를 등록한다. analyze 함수는 호출자 토큰으로 RLS가 적용된 archive_owner 행을 조회한 뒤에만 분석한다. OPENAI_API_KEY는 Edge Function Secrets에만 설정한다. 사용자 도메인 변경 시 APP_ORIGIN과 인증 URL을 갱신한다.

레시피 목록은 버전이 있는 단일 DB 행에 저장한다. 다른 기기의 변경은 새로고침으로 조회한다. 사진은 비공개 버킷에 별도 저장한다. 네트워크 장애로 사진 업로드 후 DB 반영에 실패하면 연결되지 않은 파일이 남을 수 있다.

## 기존 자료

로컬 HTTP 모드는 브라우저의 localStorage와 IndexedDB를 사용한다. Pages에서 로그인한 후 기존 기록 복사를 선택하면 해당 주소와 브라우저에 있는 기록을 원본 삭제 없이 복사한다. 다른 주소의 기록은 JSON으로 이전한다. JSON에는 원본 사진이 포함되지 않으며 가져올 때 같은 ID를 건너뛴다.

테스트는 프로젝트 루트에서 node --test tests/archive.test.cjs 로 실행한다.
