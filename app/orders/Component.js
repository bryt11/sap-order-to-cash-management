sap.ui.define(['sap/ui/core/UIComponent', 'otc/Main'], function (UIComponent, Main) {
    'use strict';
    return UIComponent.extend('otc.Component', {
        createContent: function () { return Main.create(); }
    });
});
