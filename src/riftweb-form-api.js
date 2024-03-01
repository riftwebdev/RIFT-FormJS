import Swal from 'sweetalert2';
import $ from 'jquery';
require('bootstrap-notify')

window.body = $('body');

window.submitForm = function submitForm(url, method, action, formData, type, update, notify_time = 5000, isCalendar = false) {
    $.ajax({
        url: url,
        type: method,
        headers: {
            'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content')
        },
        dataType: 'json',
        processData: false,
        contentType: false,
        data: formData,
        success: function (response) {
            $('.ajaxFormError').remove();
            if (type === 'auth') {
                location.reload();
            }
            if (response.status === 'success' || response.status === 'true' || response.status === true) {
                if (response.data.update && response.data.update.length > 0) {
                    $.each(response.data.update, function (i, v) {
                        let el = $('#' + i);
                        if (el.length > 0) {
                            el.html(v);
                        }
                    })
                }

                if (response.data.scroll && response.data.scroll.length > 0) {
                    $('html, body').animate({
                        scrollTop: $('#' + response.data.scroll).offset().top
                    });
                }

                if (response.data.datatable && response.data.datatable.length > 0) {
                    $.each(response.data.datatable, function (i, v) {
                        $('#' + v).DataTable().ajax.reload();
                    });
                }

                if (response.data.remove && response.data.remove.length > 0) {
                    $.each(response.data.remove, function (i, v) {
                        $('#' + v).remove();
                    })
                }

                if (response.data.redirect && response.data.redirect.length > 0) {
                    setTimeout(function () {
                        if (response.data.redirect === 'refresh') {
                            location.reload()
                        } else {
                            window.location.href = response.data.redirect;
                        }
                    }, notify_time);
                }

                $('.modal').modal('hide');

                window.formNotify(action, response.status === 'success', type, notify_time);
            } else {
                window.formNotify(action, false, type, notify_time);
            }
        },
        error: function (err) {
            $('.ajaxFormError').remove();
            window.formNotify(action, false, type, notify_time);
            if (err.status === 422) {
                // when status code is 422, it's a validation issue

                $('#success_message').fadeIn().html(err.responseJSON.message);

                // display errors on each form field
                $.each(err.responseJSON.errors, function (i, error) {
                    let el = $(document).find('[name="' + i + '"]');
                    el.after($('<div class="ajaxFormError alert alert-danger mt-2"><span>' + error[0].replace(i.replace('_', ' '), el.attr('data-title')) + '</span></div></div>'));
                });
            }
        },
        complete: function () {
        }
    });
}

window.swalFormAction = function swalFormAction(
    action,
    type,
    url,
    method,
    formData,
    update,
    notifyTime = 2500
) {
    if (action === 'patch' || action === 'delete') {
        let status = 'warning';

        let notificationParams = window.getNotifyParams(action, status, type);
        Swal.fire({
            icon: 'warning',
            title: notificationParams.title,
            text: notificationParams.description,
            showCancelButton: true,
            showCloseButton: false,
            confirmButtonText: notificationParams.button,
            cancelButtonText: notificationParams.cancel
        }).then((result) => {
            if (result.isConfirmed) {
                submitForm(url, method, action, formData, type, update, notifyTime);
            }
        });
    } else {
        submitForm(url, method, action, formData, type, update, notifyTime);
    }
}

window.getNotifyParams = function getNotifyParams(type, status, page_type) {
    if (status === true || status === 'true') {
        status = 'success';
    }
    if (status === false || status === 'false') {
        status = 'error';
    }

    let notifyParams = {
        title: '<strong>' + window.language[page_type]['notifications'][type][status]['title'] + "</strong>",
        description: window.language[page_type]['notifications'][type][status]['description'],
        button: window.language[page_type]['notifications'][type][status]['button'] ?? '',
        cancel: window.language['general']['cancel']
    };

    if (status === 'success') {
        notifyParams.icon = 'ci-check-circle';
        notifyParams.type = 'success';
    } else {
        notifyParams.icon = 'ci-close-circle';
        notifyParams.type = 'danger';
    }

    return notifyParams;
}

window.formNotify = function formNotify(type, status, page_type, notify_time = 5000) {
    if (status !== false && status !== 'error') {
        status = 'success';
    }

    let params = getNotifyParams(type, status, page_type);

    $.notify({
        icon: params.icon,
        title: params.title,
        message: "<br>" + params.description
    }, {
        element: 'body',
        type: params.type,
        animate: {
            enter: 'animated flipInY',
            exit: 'animated flipOutY'
        },
        placement: {
            from: 'bottom',
            align: 'right'
        },
        delay: notify_time
    });
}
body.on('submit', '.ajax', function (e) {
    e.preventDefault();

    if (typeof tinymce !== 'undefined') {
        tinymce.triggerSave();
    }

    let url = $(this).attr('action');
    let method = $(this).attr('method');
    let action = $(this).attr('data-action');
    let type = $(this).attr('data-type');
    let update = $(this).attr('data-update');
    let formData = new FormData($(this).get(0));

    /* Special Stuff */
    $(this).find('[data-ckeditor]').each(function (i) {
        formData.append($(this).attr('name'), $('div[data-id=' + $(this).attr('data-ckeditor') + ']').html())
    });

    swalFormAction(
        action,
        type,
        url,
        method,
        formData,
        update,
        2500
    );
});
