# MedGuide

Aplicação web para conectar pacientes e profissionais de saúde. O repositório reúne a interface Next.js e a API REST Express em dois projetos independentes, executados em conjunto no desenvolvimento local.

## Arquitetura

```mermaid
flowchart LR
  U[Paciente ou médico] --> W[Front-end Next.js<br/>localhost:3000]
  W -->|HTTP e Bearer token| A[API Express<br/>localhost:8080]
  A --> D[(SQLite local)]
```

| Pasta | Responsabilidade | Tecnologias |
| --- | --- | --- |
| [`medguide_front/`](medguide_front/README.md) | Interface, formulários, painéis, busca e navegação por perfil | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| [`Medguide/`](Medguide/README.md) | Autenticação, perfis, consultas, dados clínicos e API REST | Node.js, Express, TypeScript, JWT, SQLite |

## Requisitos

- Node.js e npm instalados. Node.js 20 LTS é a versão recomendada para desenvolvimento; confira também os requisitos declarados nos `package.json`.
- Portas locais `3000` para o front-end e `8080` para a API.
- Execute cada projeto em um terminal próprio.

## Configurar e executar

No desenvolvimento local, nenhum arquivo `.env` ou `.env.local` é necessário. Os endereços, a chave JWT e o segredo de sessão têm padrões locais no código; o SQLite é criado automaticamente. Abra dois terminais na raiz do repositório e execute os comandos abaixo.

### API

```powershell
Set-Location .\Medguide
npm ci
npm run dev
```

A API escuta na porta `8080`. Acesse `http://localhost:8080/api/health` para verificar sua disponibilidade.

### Front-end

Em outro terminal, a partir da raiz do repositório:

```powershell
Set-Location .\medguide_front
npm ci
npm run dev
```

Abra `http://localhost:3000`. Se o Next.js iniciar em outra porta, atualize `FRONTEND_ORIGIN` na configuração da API e reinicie o serviço.

## Fluxos principais

- Cadastro, login e perfis separados para pacientes e médicos.
- Busca de profissionais por nome e especialidade.
- Agendamento e consulta de atendimentos.
- Painel médico para alterar o estado da consulta e registrar dados clínicos e medicamentos.
- Painel médico para solicitar exames por consulta; pedidos ficam salvos no SQLite e aparecem na consulta do paciente.
- Painel do paciente para visualizar consultas, prescrições e registrar confirmação de doses.

O front-end chama a API em `${NEXT_PUBLIC_API_URL}/api`. Para operações autenticadas, envia o JWT no cabeçalho `Authorization: Bearer <token>`. A sessão NextAuth também existe no cliente, portanto as duas partes da autenticação precisam seguir os fluxos já implementados em cada página e serviço.

Rotas mais usadas:

| Operação | Caminhos |
| --- | --- |
| Saúde | `GET /api/health` |
| Paciente | `POST /api/pacient/register`, `POST /api/pacient/login`, `GET/PUT /api/pacient/profile` |
| Médico | `POST /api/doctor/register`, `POST /api/doctor/login`, `GET/PUT /api/doctor/profile` |
| Exames | `POST /api/exam-requests`, `GET /api/exam-requests/mine`, `PUT /api/exam-requests/:id/status` |
| Busca | `GET /api/doctor/search`, `GET /api/doctor/specialties` |
| Consultas | `POST /api/appointments`, `GET /api/appointments/pacient/:patientId`, `GET /api/appointments/doctor/:doctorId`, `PUT/DELETE /api/appointments/:id` |
| Doses | `GET/POST /api/appointments/:id/medications/doses` |

## Scripts de validação

Execute cada comando dentro da pasta do respectivo projeto.

```powershell
# API
npm run build
npm start

# Front-end
npm run lint
npm run build
npm start
```

O script `npm test` da API ainda é um placeholder e não executa testes automatizados. A documentação técnica existente está em `medguide_front/docs/entrega-bloco-03.md`.

## Segurança e dados locais

Os segredos padrão e endereços automáticos são exclusivos para desenvolvimento local. Em produção, configure segredos fortes e origens próprias do ambiente. Arquivos `.env`, `.env.local`, tokens e bancos SQLite locais não devem ser versionados. Use dados fictícios nos ambientes de demonstração e revise autorização, armazenamento persistente e backups antes da publicação.
