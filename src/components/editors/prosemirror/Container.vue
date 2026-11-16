<template>
  <div style="display: flex; flex-direction: column; padding: 0 12px 6px; width: 100%">
    <slot name="tabs" />
    <div style="height: 6px" />
    <p style="margin: 0 0 12px 0; text-align: center; color: lightgray; cursor: default;">--*--</p>
    <slot/>
    <p style="margin: 12px 0 0 0; text-align: center; color: lightgray; cursor: default;">--*--</p>
  </div>
</template>