/* 홈페이지가 보는 배포 저장소. 관리자 프로그램이 새 버전과 공지를 올리는 곳과 같은 곳입니다.
   key는 관리자 프로그램의 서명을 확인하는 공개키(런처에 들어 있는 것과 같음)입니다. 비밀번호나 토큰이 아니라서 공개되어도 괜찮습니다. */
window.SITE = {
  owner: 'AreisAre', repo: 'ForgerRNG', branch: 'main',
  raw: 'https://raw.githubusercontent.com', api: 'https://api.github.com',
  keys: [{ id: 'c1a460a64d47e7b5', pub: 'CiSPPS3aZo7wo1YJzJ7Hs6PDFV0fse60ol30FZGNfEU=' }],
  every: 5 * 60 * 1000,
};
