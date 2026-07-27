# Cofre Senha 🔐

O **Cofre Senha** é um gerenciador de senhas e arquivos desktop desenvolvido com foco extremo em segurança, privacidade e personalização. Ele foi projetado para armazenar senhas, dados de usuários, arquivos seguros e anotações de forma totalmente local e blindada.

**Zero dependência de internet:** O aplicativo é 100% offline, garantindo que os dados permaneçam sob controle exclusivo do usuário em sua máquina.

---

## 🛡️ Segurança em Primeiro Lugar

- **Criptografia Militar:** Todos os seus dados são criptografados fisicamente no disco utilizando o algoritmo de grau militar **AES-256-GCM**.
- **Segurança de Memória:** Sua senha mestre é protegida e processada usando derivações complexas (PBKDF2) e nunca é gravada em arquivos de configuração ou logs.
- **Proteção Anti Força Bruta:** Sistema interno contra tentativas repetitivas de login que escala o bloqueio de forma exponencial para proteger contra ataques locais.
- **Bloqueio Automático:** Configuração nativa de inatividade que tranca automaticamente a sua sessão após períodos de ociosidade, exigindo a senha novamente.
- **Código Único de Autenticidade:** Criação de um identificador especial (Hash) gerado apenas uma vez e indispensável para ações vitais. *Por segurança, o sistema agora bloqueia o salvamento automático deste código, garantindo máxima proteção.*

---

## ✨ Principais Funcionalidades

### 1. Gerenciamento de Senhas e Contas
- Organização inteligente através de Grupos personalizáveis com cores (Tags) e ícones imersivos.
- Interface dividida com opções de visualização responsiva em **Grade (Cards)** ou **Lista**.
- Tabela rica em detalhes com mascaramento de senha, alternador de visibilidade (olho), cópia rápida, categorias e favoritos (⭐).
- Menu lateral interativo (Drawer Modal) para adicionar e editar senhas com visualização da força em tempo real.

### 2. Gerador de Senhas Offline
- Motor criptograficamente seguro (`window.crypto.getRandomValues`) gerando chaves à prova de adivinhações algorítmicas.
- Personalização extrema: Controle deslizante (slider) de **6 a 64 caracteres**.
- Inclusão/exclusão de letras maiúsculas, minúsculas, símbolos, números e até a exclusão inteligente de *caracteres ambíguos* (0, O, I, l, 1).
- Avaliador visual de Força da Senha integrado com cores vibrantes.

### 3. Anotações Privadas
- Painel duplo avançado (Split-view) para organização e edição rápida.
- Espaço seguro (criptografado) para textos que exigem privacidade total, como chaves de API ou diários.
- Barra de formatação rica integrada (**Negrito**, *Itálico*, <u>Sublinhado</u>, Listas e `Código`).
- Auto-save inteligente (sem necessidade de apertar botões para salvar) e estatísticas em tempo real de contagem de palavras/caracteres.

### 4. Cofre Local de Arquivos
- Importe arquivos cruciais de seu disco e oculte dentro da camada criptográfica.
- O arquivo é copiado fisicamente para a pasta segura e ilegível do banco de dados, podendo ser exportado e lido apenas por dentro do app.

### 5. Personalização Premium 
- Construção baseada em variáveis CSS modernas e Design Tokens flexíveis: mude entre o modo **Claro**, **Escuro** ou siga as configurações do **Sistema**.
- Layout aprimorado com micro-animações, dicas visuais fluídas (Tooltips) e painéis suspensos.
- Suporte multilíngue implementado (PT, EN, ES) através de um menu Dropdown ágil e reativo.
- Troca de Cor Principal (Primary Color) da interface do app num piscar de olhos.

---

## 💻 Stack de Tecnologias

Foi dispensado o uso de pesados frameworks frontend para extrair a máxima performance da engine web do Electron (V8) utilizando Vanilla Scripting, o que torna a inicialização brutalmente rápida.

- **Desktop Framework:** Electron, Node.js
- **Banco de Dados Local:** SQLite (via `better-sqlite3`)
- **Segurança:** `crypto` (módulo nativo Node.js AES-256 e scrypt/pbkdf2), `bcryptjs`
- **Frontend / UI:** HTML5 semântico, CSS3 (Variáveis Globais e Painéis Modais), Vanilla JS
- **Ícones e Úteis:** `simple-icons`, `uuid`
- **Empacotador:** `electron-builder`

---

## 🛠️ Como instalar e rodar (Desenvolvedor)

### Pré-requisitos
- **Node.js** e **NPM** (versões LTS)
- Para rodar este projeto, você precisará das ferramentas de desenvolvimento C++ no Windows *(Visual Studio Build Tools - Desktop development with C++)*, pois o módulo de segurança local `better-sqlite3` realiza uma compilação nativa no Node para alcançar o topo de desempenho na sua arquitetura local.

### Passos

1. Clone este repositório para sua máquina.
2. Abra o terminal na raiz do diretório.
3. Instale as dependências:
   ```bash
   npm install
   ```
4. *Opcional:* Se houver problemas com o `better-sqlite3` após a instalação, rode o comando de rebuild do electron:
   ```bash
   npm run postinstall
   ```

### 🚀 Scripts Disponíveis

- **`npm start`**: Inicia a aplicação normalmente.
- **`npm run dev`**: Roda a aplicação em modo de desenvolvimento (com aba de inspeção ativada).
- **`npm run build`**: Empacota o aplicativo para distribuição, gerando o instalador do Windows (através do `electron-builder`).
