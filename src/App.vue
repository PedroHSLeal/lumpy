<template>
  <div id="app-container">
    <Topbar v-if="anyApplication" class="app-topbar">
      <div class="cell brand">
        <button class="quiet rail-toggle" type="button" @click="showWorkspace = !showWorkspace" :aria-pressed="showWorkspace" aria-label="Mostrar ou esconder a lateral" :title="showWorkspace ? 'Esconder a lateral' : 'Mostrar a lateral'">
          <Icon width="20" height="20" icon="material-symbols:menu-rounded" />
        </button>
        <img class="lumpy" :src="logo" alt="Lumpy">
        <span class="wordmark">Stackeditto</span>
      </div>

      <div class="cell field wide-only">
        <span class="label">Workspace</span>
        <span class="value">{{ workspaceName }}/</span>
      </div>
      <div class="cell field wide-only">
        <span class="label">Extensões</span>
        <span class="value">{{ extensionCountLabel }}</span>
      </div>

      <div class="cell menus">
        <DropdownMenu>
          <template #trigger-button="{ showModalFn, modal }">
            <button type="button" @click="showModalFn" :aria-expanded="modal">
              Projeto
              <Icon width="18" height="18" :icon="modal ? 'material-symbols:arrow-drop-up-rounded' : 'material-symbols:arrow-drop-down-rounded'" />
            </button>
          </template>
          <template #dropdown="{ showModalFn }">
            <button v-if="!anyApplication" @click="() => { populateDirectory(); showModalFn() }">Abrir Workspace</button>
            <button v-if="anyApplication" @click="() => { populateDirectory(false); showModalFn() }">Recarregar Workspace</button>
            <button v-if="anyApplication" @click="() => { showNewResourceModal(ModalOperation.DIRECTORY, store.$state.directory!, false); showModalFn() }">Nova Pasta</button>
            <button v-if="anyApplication" @click="() => { showNewResourceModal(ModalOperation.FILE, store.$state.directory!, false); showModalFn() }">Novo Arquivo</button>
            <button v-if="anyApplication && !isMobile" @click="() => { showOrCreateExtension(); showModalFn() }">Extensões</button>
          </template>
        </DropdownMenu>

        <DropdownMenu v-if="anyApplication">
          <template #trigger-button="{ showModalFn, modal }">
            <button type="button" @click="showModalFn" :aria-expanded="modal">
              Arquivo
              <Icon width="18" height="18" :icon="modal ? 'material-symbols:arrow-drop-up-rounded' : 'material-symbols:arrow-drop-down-rounded'" />
            </button>
          </template>
          <template #dropdown="{ showModalFn }">
            <button :disabled="!fileKey" @click="() => { saveFile(); showModalFn() }">Salvar Arquivo</button>
            <!-- TODO: salvar todas as alteracoes no opened files -->
          </template>
        </DropdownMenu>
      </div>
    </Topbar>

    <div id="widgets" :class="{ 'rail-open': anyApplication && showWorkspace }">
      <Workspace v-if="showWorkspace" class="rail" @onSelectDirectory="selectDirectory" @onSelectFile="openFile" @onSelectOpenedFile="reopenFile" @onCloseOpenedFile="closeOpenedFile" @menuAction="triggerMenuAction" :openedFiles="openedFiles" :activeFile="fileKey" :workspaceData="store.$state.directory" />
      <Welcome v-if="!anyApplication" @action="triggerWelcomeAction" class="welcome-area" />
      <div v-if="anyApplication && fileValue" class="editor-area fancy-scroll">
        <Editor :value="fileValue" @save="saveFile" />
      </div>
      <div v-else-if="anyApplication" class="editor-area editor-empty">
        <p>Nenhuma nota aberta. Escolha um arquivo no Workspace.</p>
      </div>
    </div>

    <ExtensionModal v-if="showExtension && !isMobile" :extensionFolder="store.$state.configDirectory!" @onNewResource="(op) => showNewResourceModal(op, store.$state.configDirectory!, false)" @onConfirm="reloadDirectoryStructure" @onClose="() => showExtension = false" />
    <NewFileOrDirectoryModal v-if="showNewResource" :workspace="newResourceWorkspace!" :operation="newResourceOperation!" @onConfirm="saveNewFileOrDirectory" @onCancel="showNewResource = false" />
    <RenameResourceModal v-if="showRenameResource" :resourceName="renameResourceName" :operation="renameResourceOperation!" @onConfirm="renameResource" @onCancel="() => showRenameResource = false" />
    <FirstStepsModal v-if="showFirstSteps" @onClose="() => showFirstSteps = false" />
    <DiscardChangesModal v-if="pendingClose" :path="pendingClose" @onCancel="pendingClose = null" @onDiscard="confirmClose(false)" @onSave="confirmClose(true)" />
    <DeleteResourceModal v-if="showDeleteResource" :operation="deleteResourceOperation!" @onConfirm="deleteResource" @onCancel="() => showDeleteResource = false" />

    <Transition>
      <LoadingModal v-if="showLoading" />
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';

import { Icon } from "@iconify/vue";
import { useMediaQuery } from "@vueuse/core";

import Workspace from './components/Workspace.vue';
import Topbar from './components/Topbar.vue';
import ExtensionModal from './components/modals/ExtensionModal.vue';
import NewFileOrDirectoryModal from './components/modals/NewFileOrDirectoryModal.vue';
import RenameResourceModal from './components/modals/RenameResourceModal.vue';
import DeleteResourceModal from './components/modals/DeleteResourceModal.vue';
import DiscardChangesModal from './components/modals/DiscardChangesModal.vue';
import LoadingModal from './components/modals/LoadingModal.vue';
import FirstStepsModal from './components/modals/FirstStepsModal.vue';
import DropdownMenu from './components/DropdownMenu.vue';
import Editor from './components/Editor.vue';
import Welcome from './components/Welcome.vue';

import type { CustomDirectory, CustomFile } from './models/file-system';
import { ModalOperation } from './models/file-system';

import { useFileSystem } from './services/file-system';

import { EXTENSION_STRUCTURE, useUntrustedScripts, useUntrustedModules } from '@/services/untrusted-code-extensions';

import { useFileSystemStore } from './store/file-system';
import { getProsemirrorText, isDocDirty, markDocSaved, replaceProsemirrorDoc, useEditorState } from './services/prosemirror';
import { useNoteStatus } from './services/note-status';
import logo from './assets/Phantom.svg';
import { useOpenFiles } from './services/opened-files';
import { type Value } from './services/markdown/remark';

import type { MenuAction } from './models/workspace';
import type { WelcomeAction } from './models/welcome';
import { useFileSystemManipulation } from './services/file-system/utils';

let fs: ReturnType<typeof useFileSystem>;

const of = useOpenFiles();
const noteStatus = useNoteStatus();
const fsImpl = useFileSystemManipulation();

const { executeUntrustedScript } = useUntrustedScripts();
const { registerUntrustedModules } = useUntrustedModules();
const store = useFileSystemStore();
const isMobile = useMediaQuery("(max-width: 560px)");

// campos do cabeçalho: nome da pasta aberta e quantos scripts de extensão foram carregados
const workspaceName = computed(() => store.$state.directory?.handle?.name ?? "");
const extensionCountLabel = computed(() => {
  const count = store.$state.configDirectory
    ? fsImpl.getAllFilesFromDirectory(store.$state.configDirectory).filter(file => file.extensionFile == "js" && file.size > 0).length
    : 0;
  return `${String(count).padStart(2, "0")} ${count == 1 ? "carregada" : "carregadas"}`;
});

const anyApplication = computed(() => store.$state.originalHandler != null);

const selectedDirectory = shallowRef<CustomDirectory | null>(null);

const fileKey = shallowRef<string>("");
const fileValue = shallowRef<CustomFile>();

const openedFiles = computed(() => of.getOpenedFiles().value);

const showWorkspace = ref<boolean>(false);
const showExtension = ref<boolean>(false);
const showEditor = ref<boolean>(false);
const showLoading = ref<boolean>(false);
const showFirstSteps = ref<boolean>(false);

const showRenameResource = ref<boolean>(false);
const renameResourceName = ref("");
const renameResourceOperation = ref<ModalOperation | null>(null);

const showDeleteResource = ref<boolean>(false);

// fechar a nota ativa com alterações não salvas para no diálogo de descartar
const pendingClose = ref<string | null>(null);
const { state: editorState } = useEditorState();
const deleteResourceOperation = ref<ModalOperation | null>(null);

const showNewResource = ref<boolean>(false);
const newResourceWorkspace = shallowRef<CustomDirectory | null>(null);
const newResourceOperation = ref<ModalOperation | null>(null);

let resourceActionData: CustomDirectory | CustomFile | null = null;

// o host: o que as extensões enxergam além de registerHtmlBlock/getModule (a pasta aberta e a nota ativa).
// O agent harness (playground/agent-harness) depende dele. Caminhos de nota são relativos à pasta, sem o nome dela.
(globalThis as any).stackedittoHost = {
  get workspace() { return store.$state.originalHandler as FileSystemDirectoryHandle | null; },
  editor: {
    getNotePath: () => fileKey.value.endsWith(".md") ? fileKey.value.split("/").slice(1).join("/") : null,
    getMarkdown: () => getProsemirrorText(),
    setMarkdown: (text: string) => replaceProsemirrorDoc(text),
    saveNote: () => saveFile(),
  },
};

onMounted(() => { });

async function populateDirectory(openDirectoryPicker = true) {
  if (!fs) return;

  if (openDirectoryPicker) {
    store.$patch({ originalHandler: await fs.openDirectory() });
  }

  const directoryStructure = await fs.buildDirectoryStructure(store.$state.originalHandler as any);
  const project = fsImpl.populateDirectory(directoryStructure);

  if (!project) return;

  store.$patch({
    directory: project.directory,
    configDirectory: project.applicationDirectory
  });

  if (project.applicationDirectory)
    await executeUntrustedScripts();

  showWorkspace.value = true;
  showEditor.value = true;
}

async function executeUntrustedScripts() {
  let userUntrustedFiles = fsImpl.getAllFilesFromDirectory(store.$state.configDirectory!);

  let userUntrustedModules = userUntrustedFiles.filter(file => file.extensionFile == "mjs")
    .map(({ text, webkitRelativePath }) => ({ text: text, webkitRelativePath }));

  let userUntrustedScripts = userUntrustedFiles.filter(file => file.extensionFile == "js" && file.size > 0)
    .map(file => file.text());

  await executeUntrustedScript(userUntrustedScripts);
  await registerUntrustedModules(userUntrustedModules);
}

// grava no handle do arquivo da aba ativa (antes usava o "último aberto", que não acompanhava a troca de aba
// e fazia o conteúdo de um arquivo ser salvo por cima de outro)
async function saveFile(): Promise<boolean> {
  const opened = of.getFile(fileKey.value);
  if (!opened) return false;
  const path = fileKey.value;
  try {
    await fsImpl.saveFile(opened.handler, await getProsemirrorText());
  } catch (error) {
    // a casa do carimbo mostra a falha; a nota continua marcada como não salva
    console.error(error);
    noteStatus.markFailed(path, error instanceof Error ? error.message : String(error));
    return false;
  }
  // o carimbo SALVO: a nota volta a estar limpa e ganha a data desta gravação
  markDocSaved();
  noteStatus.markSaved(path);
  return true;
}

async function reloadDirectoryStructure() {
  await populateDirectory(false);
}

async function showOrCreateExtension() {
  if (!store.$state.configDirectory && store.$state.originalHandler) {
    const configDirectory = await fsImpl.createNewDirectory(store.$state.originalHandler as any, EXTENSION_STRUCTURE.EXTENSION_FOLDER);
    await fsImpl.createNewFile(configDirectory, EXTENSION_STRUCTURE.INDEX__JS.fileName, EXTENSION_STRUCTURE.INDEX__JS.content);
    await populateDirectory(false);
  }

  showExtension.value = true;
}

async function showNewResourceModal(operation: ModalOperation, defaultDir: CustomDirectory, isChosenDir: boolean) {
  newResourceWorkspace.value = isChosenDir ? selectedDirectory.value : defaultDir;
  newResourceOperation.value = operation;
  showNewResource.value = true;
}

async function showRenameResourceModal(operation: ModalOperation, priorResourceName: string) {
  renameResourceName.value = priorResourceName;
  renameResourceOperation.value = operation;
  showRenameResource.value = true;
}

async function showDeleteResourceModal(operation: ModalOperation) {
  deleteResourceOperation.value = operation;
  showDeleteResource.value = true;
}

async function selectDirectory(directory: CustomDirectory) {
  if (isMobile.value) {
    showWorkspace.value = false;
  }

  selectedDirectory.value = directory;
}

async function saveTemporaryChangesInFile(fileHandle: FileSystemFileHandle, fileRelativePath: string, contentToSave: Value) {
  of.setLastOpenedFile(fileHandle, contentToSave);
  of.setFile(fileRelativePath, fileHandle, contentToSave);
}

// o File da árvore é um snapshot da carga do workspace e o navegador o invalida quando o arquivo é gravado;
// lê pelo handle para pegar o conteúdo atual
async function readFresh(file: CustomFile) {
  return await (await file.handle.getFile()).text();
}

async function openFile(fileInWorkspace: CustomFile) {
  if (isMobile.value) {
    showWorkspace.value = false;
  }

  if (of.hasFile(fileInWorkspace.webkitRelativePath)) {
    of.updateFile(fileKey.value, await getProsemirrorText());
    of.setLastOpenedFile(fileInWorkspace.handle, await readFresh(fileInWorkspace));
  }
  else
    await saveTemporaryChangesInFile(fileInWorkspace.handle, fileInWorkspace.webkitRelativePath, await readFresh(fileInWorkspace));

  fileKey.value = fileInWorkspace.webkitRelativePath;
  fileValue.value = fileInWorkspace;
}

async function reopenFile(openedFileRelativePath: string) {
  if (isMobile.value) {
    showWorkspace.value = false;
  }

  let viewTextContent = await getProsemirrorText();

  of.updateFile(fileKey.value, viewTextContent);

  fileKey.value = openedFileRelativePath;

  const opened = of.getFile(openedFileRelativePath);
  if (opened) of.setLastOpenedFile(opened.handler, opened.value);

  let customFile = fsImpl.findFileHandler(store.$state.directory!, openedFileRelativePath);

  fileValue.value = customFile;
}

// a nota ativa com alterações não fecha direto: o diálogo pergunta se salva ou descarta
async function closeOpenedFile(openedFileRelativePath: string) {
  if (openedFileRelativePath == fileKey.value && isDocDirty(editorState.value)) {
    pendingClose.value = openedFileRelativePath;
    return;
  }
  await discardAndClose(openedFileRelativePath);
}

async function confirmClose(save: boolean) {
  const path = pendingClose.value;
  if (!path) return;
  if (save && !(await saveFile())) {
    // a gravação falhou: a nota fica aberta e a casa do carimbo mostra o erro
    pendingClose.value = null;
    return;
  }
  pendingClose.value = null;
  await discardAndClose(path);
}

// fecha a aba (descarta as edições não salvas dela); se era a ativa, passa para a vizinha ou esvazia o editor
async function discardAndClose(openedFileRelativePath: string) {
  const files = openedFiles.value;
  const index = files.indexOf(openedFileRelativePath);

  of.deleteFile(openedFileRelativePath);

  if (openedFileRelativePath != fileKey.value) return;

  const neighbour = files[index + 1] ?? files[index - 1];
  if (neighbour) {
    await reopenFile(neighbour);
  } else {
    fileKey.value = "";
    fileValue.value = undefined;
  }
}

async function triggerWelcomeAction(type: WelcomeAction) {
  if (type == 'firstSteps') {
    showFirstSteps.value = true;
    return;
  }

  switch (type) {
    case 'tour':
    fs = useFileSystem("inMemory");
      break;
    case 'openWorkspace':
    fs = useFileSystem("physical");
      break;
    default:
      break;
  }

  await populateDirectory(true);
}

async function triggerMenuAction(type: MenuAction, resource: CustomDirectory | CustomFile) {
  switch (type) {
    case 'newFile':
      showNewResourceModal(ModalOperation.FILE, (resource as CustomDirectory), false);
      break;
    case 'newDirectory':
      showNewResourceModal(ModalOperation.DIRECTORY, (resource as CustomDirectory), false);
      break;
    case 'renameFile':
      showRenameResourceModal(ModalOperation.FILE, resource.handle.name);
      break;
    case 'renameDirectory':
      showRenameResourceModal(ModalOperation.DIRECTORY, resource.handle.name);
      break;
    case 'deleteFile':
      showDeleteResourceModal(ModalOperation.FILE);
      break;
    case 'deleteDirectory':
      showDeleteResourceModal(ModalOperation.DIRECTORY);
      break;
    default:
      break;
  }

  resourceActionData = resource;
}

async function saveNewFileOrDirectory(directory: CustomDirectory, operation: ModalOperation, name: string) {
  if (!directory.handle) return;

  if (operation == ModalOperation.FILE) await fsImpl.createNewFile(directory.handle, name, "");
  else if (operation == ModalOperation.DIRECTORY) await fsImpl.createNewDirectory(directory.handle, name);

  await populateDirectory(false);

  showNewResource.value = false;

  await reloadDirectoryStructure();
}

async function renameResource(operation: ModalOperation, newResourceName: string) {
  if (resourceActionData?.handle.name == newResourceName) return;

  if (resourceActionData) {
    if (operation == ModalOperation.FILE) {
      let fileHandle = of.hasFile(resourceActionData.webkitRelativePath)
        ? of.getFile(resourceActionData.webkitRelativePath)!.handler
        : (resourceActionData as CustomFile).handle;

      await fsImpl.renameFile((resourceActionData as CustomFile).directoryHandle, (resourceActionData as CustomFile).name, newResourceName, await (await fileHandle.getFile()).text());
    }
    else if (operation == ModalOperation.DIRECTORY) {
      showLoading.value = true;

      let parentResourceRelativePath = resourceActionData.webkitRelativePath.split("/").slice(0, -1);

      let parentDirectory = parentResourceRelativePath.length == 1 && store.$state.directory?.webkitRelativePath == parentResourceRelativePath[0]
        ? store.$state.directory
        : fsImpl.findDirectoryHandler(store.$state.directory!, parentResourceRelativePath.join("/"));

      let oldDirectoryToDelete = fsImpl.findDirectoryHandler(store.$state.directory!, resourceActionData.webkitRelativePath);

      await fsImpl.renameDirectory(parentDirectory!.handle, (resourceActionData as CustomDirectory).handle, newResourceName);

      await reloadDirectoryStructure();

      if (oldDirectoryToDelete)
        await fsImpl.deleteDirectory(parentDirectory!.handle, oldDirectoryToDelete.handle, true);

      showLoading.value = false;
    }
  }

  showRenameResource.value = false;

  await reloadDirectoryStructure();
}

async function deleteResource(operation: ModalOperation) {
  if (resourceActionData) {
    if (operation == ModalOperation.FILE) {
      await fsImpl.deleteFile((resourceActionData as CustomFile).directoryHandle, (resourceActionData as CustomFile).name);

      of.deleteFile(resourceActionData.webkitRelativePath);

      if (fileKey.value == resourceActionData.webkitRelativePath) {
        fileKey.value = "";
        fileValue.value = undefined;
      }
    }
    else if (operation == ModalOperation.DIRECTORY) {
      await fsImpl.deleteDirectory(store.$state.originalHandler as any, (resourceActionData as CustomDirectory).handle, true);
    }
  }

  showDeleteResource.value = false;

  await reloadDirectoryStructure();
}

</script>

<style scoped lang="scss">
#app-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100vw;
}

// cabeçalho do formulário: células separadas por réguas verticais
.app-topbar {
  flex: 0 0 var(--topbar-height);

  .cell {
    display: flex;
    align-items: center;
    padding: 0 14px;
    border-right: 1px solid var(--rule);
  }

  .brand {
    gap: 10px;
    padding-left: 8px;
    border-right-color: var(--ink);
  }

  .rail-toggle {
    min-height: 34px;
    padding: 0 6px;

    &[aria-pressed="true"] {
      background: var(--stamp-wash);
      color: var(--stamp);
    }
  }

  .lumpy {
    height: 26px;
    width: auto;
  }

  .wordmark {
    font: 700 22px/1 var(--font-label);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .field {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    min-width: 150px;
  }

  .menus {
    gap: 8px;
    border-right: 0;
  }
}

#widgets {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}

.rail {
  flex: 0 0 var(--rail-width);
  width: var(--rail-width);
}

.welcome-area {
  flex: 1 1 auto;
}

// a coluna da nota é o eixo da tela; o papel do formulário fica em volta
.editor-area {
  flex: 1 1 auto;
  min-width: 0;
  overflow: auto;
}

.editor-empty {
  display: grid;
  place-items: center;

  p {
    margin: 0;
    font: 400 14px var(--font-value);
    color: var(--label);
  }
}

@media (max-width: 760px) {
  .app-topbar .wide-only {
    display: none;
  }
}

// no celular a lateral ocupa a tela inteira enquanto está aberta
@media (max-width: 560px) {
  .rail {
    flex-basis: 100%;
    width: 100%;
  }

  #widgets.rail-open .editor-area {
    display: none;
  }

  .app-topbar .wordmark {
    display: none;
  }
}
</style>