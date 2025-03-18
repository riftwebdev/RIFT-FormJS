import Swal from 'sweetalert2';
import Notify from 'simple-notify';
import 'simple-notify/dist/simple-notify.css';
import axios from 'axios';

// CSRF Token handling
const getCSRFToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

// Add this function before the formSubmit function
window.getNotificationTranslationParameters = (type, action, status) => {
    if (
        typeof window?.riftFormTranslations === 'undefined' ||
        !window.riftFormTranslations[type]?.notifications?.[action]?.[status]
    ) {
        console.error(`RIFT Form API: Translations not found [${type}][${action}][${status}]`);
    }

    return {
        title: `<strong>${
            window.riftFormTranslations?.[type]?.notifications?.[action]?.[status]?.title ||
            'Translation not found'
        }</strong>`,
        description:
            window.riftFormTranslations?.[type]?.notifications?.[action]?.[status]?.description ||
            'Translation not found',
        button:
            window.riftFormTranslations?.[type]?.notifications?.[action]?.[status]?.button ||
            'Translation not found',
        cancel:
            window.riftFormTranslations?.general?.cancel ||
            'Cancel',
        type: status === 'success' ? 'success' : 'error'
    };
};

// Form submit handler
window.formSubmit = async (url, method, action, formData, type, notificationTimer = 5000) => {
    try {
        // Before send callback
        window.riftWebFormApiBeforeSendCallback?.();

        // Clear existing errors
        document.querySelectorAll('.ajaxFormError').forEach(el => el.remove());

        const response = await axios({
            url,
            method,
            headers: {
                'X-CSRF-TOKEN': getCSRFToken(),
                'Content-Type': 'multipart/form-data'
            },
            data: formData
        });

        const responseData = response.data;

        // Handle auth redirect
        if (type === 'auth') {
            window.location.reload();
            return;
        }

        // Handle successful response
        if (['success', 'true', true].includes(responseData.status)) {
            // Success callback
            window.riftWebFormApiSuccessCallback?.(responseData);

            // Update DOM elements
            if (responseData.data?.update) {
                Object.entries(responseData.data.update).forEach(([id, content]) => {
                    const el = document.getElementById(id);
                    if (el) el.innerHTML = content;
                });
            }

            // Scroll to element
            if (responseData.data?.scroll) {
                const target = document.getElementById(responseData.data.scroll);
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            }

            // Reload DataTables
            if (typeof DataTable !== 'undefined' && responseData.data?.datatable) {
                responseData.data.datatable.forEach(id => {
                    const table = document.getElementById(id);
                    if (table?.DataTable) table.DataTable().ajax.reload(null, false);
                });
            }

            // Remove elements
            if (responseData.data?.remove) {
                responseData.data.remove.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.remove();
                });
            }

            // Handle redirects
            if (responseData.data?.redirect) {
                setTimeout(() => {
                    responseData.data.redirect === 'refresh'
                        ? window.location.reload()
                        : window.location.href = responseData.data.redirect;
                }, notificationTimer);
            }

            // Close modals
            document.querySelectorAll('.modal').forEach(modal => {
                if (typeof modal.hide === 'function') modal.hide();
            });

            // Show success notification
            window.formNotification(type, 'success', action, notificationTimer);
            return;
        }

        // Handle API errors
        handleError(responseData, type, action, notificationTimer);

    } catch (error) {
        // Handle network/validation errors
        handleError(error, type, action, notificationTimer);

        // Show validation errors
        if (error.response?.status === 422) {
            handleValidationErrors(error.response.data.errors);
        }
    } finally {
        // Complete callback
        window.riftWebFormApiCompleteCallback?.();
    }
};

// Error handling
const handleError = (error, type, action, timer) => {
    window.riftWebFormApiErrorCallback?.(error);
    window.formNotification(type, 'error', action, timer);
};

// Validation error display
const handleValidationErrors = (errors) => {
    Object.entries(errors || {}).forEach(([field, messages]) => {
        const input = document.querySelector(`[name="${field}"]`);
        if (input && messages?.[0]) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'ajaxFormError alert alert-danger mt-2';
            errorDiv.innerHTML = `
        <span class="svg-icon svg-icon-danger svg-icon-2hx">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect opacity="0.3" x="2" y="2" width="20" height="20" rx="10" fill="currentColor"/>
            <rect x="11" y="14" width="7" height="2" rx="1" transform="rotate(-90 11 14)" fill="currentColor"/>
            <rect x="11" y="17" width="2" height="2" rx="1" transform="rotate(-90 11 17)" fill="currentColor"/>
          </svg>
        </span>
        <div class="d-flex flex-column">
          <h4 class="mb-1 text-dark">Alerta</h4>
          <span>${messages[0].replace(field, field.replace(/_/g, ' '))}</span>
        </div>
      `;
            input.after(errorDiv);
        }
    });
};

// Confirmation dialog
window.formApiActionAlert = (url, method, type, action, formData, notificationTimer = 2500) => {
    if (!['patch', 'put', 'delete'].includes(action)) {
        window.formSubmit(url, method, action, formData, type, notificationTimer);
        return;
    }

    const params = window.getNotificationTranslationParameters(type, action, 'warning');

    Swal.fire({
        icon: 'warning',
        title: params.title,
        text: params.description,
        showCancelButton: true,
        confirmButtonText: params.button,
        cancelButtonText: params.cancel,
    }).then((result) => {
        if (result.isConfirmed) {
            window.formSubmit(url, method, action, formData, type, notificationTimer);
        }
    });
};

// Notification system
window.formNotification = (type, status, action, notificationTimer = 5000) => {
    const params = window.getNotificationTranslationParameters(type, action, status);

    new Notify({
        status: params.type,
        title: params.title,
        text: params.description,
        effect: 'fade',
        type: 'outline',
        position: 'right bottom',
        showIcon: true,
        showCloseButton: true,
        autoclose: true,
        autotimeout: notificationTimer,
    });
};

// Form submission handler
document.querySelectorAll('form.riftweb-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!form.reportValidity()) {
            console.error('Form is invalid');
            window.riftWebFormApiErrorCallback?.();
            return;
        }

        // Save editor content
        if (typeof tinymce !== 'undefined') {
            tinymce.triggerSave();
        }

        const formData = new FormData(form);
        const url = form.action;
        const method = form.method.toUpperCase();
        const action = form.dataset.action;
        const type = form.dataset.type;

        // Handle CKEditor fields
        form.querySelectorAll('[data-ckeditor]').forEach(editor => {
            const content = document.querySelector(
                `[data-id="${editor.dataset.ckeditor}"]`
            )?.innerHTML || '';
            formData.append(editor.name, content);
        });

        window.formApiActionAlert(url, method, type, action, formData);
    });
});