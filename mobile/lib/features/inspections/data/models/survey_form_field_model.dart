class SurveyFormFieldModel {
  final String id;
  final String fieldKey;
  final String label;
  final String labelSw;
  final String fieldType; // text, number, select, multi_select, date, boolean, photo, voice_note
  final List<String>? options;
  final bool isRequired;
  final String? hint;

  SurveyFormFieldModel({
    required this.id,
    required this.fieldKey,
    required this.label,
    required this.labelSw,
    required this.fieldType,
    this.options,
    this.isRequired = false,
    this.hint,
  });

  factory SurveyFormFieldModel.fromJson(Map<String, dynamic> json) {
    List<String>? parsedOptions;
    if (json['options'] != null) {
      if (json['options'] is List) {
        parsedOptions = List<String>.from(json['options']);
      } else if (json['options'] is String) {
        // Option JSON array string fallback
        try {
          parsedOptions = List<String>.from(json['options']);
        } catch (_) {}
      }
    }

    return SurveyFormFieldModel(
      id: json['id'] as String,
      fieldKey: json['fieldKey'] as String,
      label: json['label'] as String,
      labelSw: json['labelSw'] as String? ?? json['label'] as String,
      fieldType: json['fieldType'] as String,
      options: parsedOptions,
      isRequired: json['isRequired'] as bool? ?? false,
      hint: json['hint'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'fieldKey': fieldKey,
      'label': label,
      'labelSw': labelSw,
      'fieldType': fieldType,
      'options': options,
      'isRequired': isRequired,
      'hint': hint,
    };
  }
}
